import {
  textOf,
  clock,
  validatePair,
  type Snapshot,
  type Unit,
  type Alignment,
  type Change,
  type Kind,
  type Layer,
  type Warning,
  type Risk,
} from './models.ts';
type Fragment = { type: 'same' | 'added' | 'removed'; text: string };
// LCS of tokens retains unchanged context; cap quadratic work for unusually long excerpts.
export function textDiff(
  left: string,
  right: string,
  granularity: 'Words' | 'Sentences' | 'Paragraphs' = 'Words',
): Fragment[] {
  const tokens = (s: string) =>
    s.match(
      granularity === 'Words'
        ? /[\p{L}\p{N}\p{M}]+|\s+|[^\s\p{L}\p{M}\p{N}]+/gu
        : granularity === 'Sentences'
          ? /[^.!?؟]+[.!?؟]*|[.!?؟]+/gu
          : /[^\n]+|\n+/gu,
    ) ?? [];
  if (left === right) return left ? [{ type: 'same', text: left }] : [];
  const a = tokens(left),
    b = tokens(right);
  if ((a.length + 1) * (b.length + 1) > 400000)
    return [
      { type: 'removed', text: left },
      { type: 'added', text: right },
    ];
  const n = b.length + 1,
    m = new Uint32Array((a.length + 1) * n);
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      m[i * n + j] =
        a[i] === b[j] ? 1 + m[(i + 1) * n + j + 1] : Math.max(m[(i + 1) * n + j], m[i * n + j + 1]);
  let i = 0,
    j = 0;
  const out: Fragment[] = [];
  const put = (type: Fragment['type'], text: string) => {
    if (out.at(-1)?.type === type) out[out.length - 1].text += text;
    else out.push({ type, text });
  };
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      put('same', a[i++]);
      j++;
    } else if (i < a.length && (j === b.length || m[(i + 1) * n + j] >= m[i * n + j + 1]))
      put('removed', a[i++]);
    else put('added', b[j++]);
  }
  return out;
}
export function align(a: Snapshot, b: Snapshot, human: Record<string, string> = {}): Alignment[] {
  validatePair(a, b);
  const L = new Map(a.units.map((u) => [u.id, u])),
    R = new Map(b.units.map((u) => [u.id, u])),
    out: Alignment[] = [];
  function group(
    left: string[],
    right: string[],
    method: string,
    reason: string,
    unresolved = false,
  ) {
    if (unresolved) {
      const available = new Set(right);
      const remaining: string[] = [];
      for (const id of left) {
        const target = human[id];
        if (target === 'unmatched')
          group([id], [], 'Human confirmed', 'Reviewed as absent from the candidate.');
        else if (target && available.delete(target))
          group(
            [id],
            [target],
            'Human confirmed',
            'Reviewer confirmed the correspondence for this session.',
          );
        else remaining.push(id);
      }
      if (!remaining.length || !available.size) return;
      left = remaining;
      right = [...available];
    }
    left.forEach((id) => L.delete(id));
    right.forEach((id) => R.delete(id));
    out.push({
      id: left.join('+') + '~' + right.join('+'),
      left,
      right,
      method,
      reason,
      unresolved,
    });
  }
  for (const id of [...L.keys()])
    if (R.has(id))
      group(
        [id],
        [id],
        'Stable ID',
        'Both snapshots declare the same immutable entity identifier.',
      );
  function components(test: (x: Unit, y: Unit) => boolean, method: string, review: boolean) {
    for (const start of [...L.values()]) {
      if (!L.has(start.id)) continue;
      const left = new Set([start.id]),
        right = new Set<string>();
      let count = -1;
      while (count !== left.size + right.size) {
        count = left.size + right.size;
        for (const x of L.values())
          for (const y of R.values())
            if ((left.has(x.id) || right.has(y.id)) && test(x, y)) {
              left.add(x.id);
              right.add(y.id);
            }
      }
      if (right.size)
        group(
          [...left],
          [...right],
          method,
          review
            ? 'The supplied correspondence needs a human decision.'
            : 'Matched by ' + method.toLowerCase() + '.',
          review ||
            (left.size > 1 && right.size > 1) ||
            (method === 'Declared key' && (left.size !== 1 || right.size !== 1)),
        );
    }
  }
  components((x, y) => x.from.includes(y.id) || y.from.includes(x.id), 'Explicit lineage', false);
  components((x, y) => !!x.key && x.key === y.key, 'Declared key', false);
  components(
    (x, y) => x.possible.includes(y.id) || y.possible.includes(x.id),
    'Fixture proposal',
    true,
  );
  for (const id of [...L.keys()]) group([id], [], 'Unmatched', 'Only present in the baseline.');
  for (const id of [...R.keys()]) group([], [id], 'Unmatched', 'Only present in the candidate.');
  return out;
}
export function semantic(before: string, after: string, annotation?: string): Warning[] {
  if (before === after) return [];
  const out: Warning[] = [];
  function warn(
    category: string,
    explanation: string,
    risk: Risk = 'High',
    basis: Warning['basis'] = 'Lexical rule',
  ) {
    out.push({
      category,
      before,
      after,
      basis,
      explanation,
      risk,
      uncertainty: 'English lexical cues can miss context, quotation or a different referent.',
      action: 'Read both excerpts and ask Research to check the supporting references.',
    });
  }
  const hedge = /\b(may|might|suggests?|possible|possibly)\b/i,
    assert = /\b(proves?|will|definitely|certain|certainly)\b/i;
  if (hedge.test(before) && assert.test(after) && !hedge.test(after))
    warn('Certainty increased', 'A hedge was replaced by assertive language.');
  if (assert.test(before) && hedge.test(after) && !assert.test(after))
    warn('Certainty reduced', 'A formerly assertive statement is qualified.', 'Medium');
  if (
    /associated with|relationship|correlat/i.test(before) &&
    /\b(caused?|causes|because)\b/i.test(after)
  )
    warn('Correlation → causation', 'Relationship language is replaced by a causal expression.');
  const cues: [string, RegExp][] = [
    ['Negation', /\b(no|not|never|without)\b/gi],
    ['Quantity or unit', /\b\d+(?:\.\d+)?(?:\s*(?:%|kg|min|hours?|days?|mm|km))?/gi],
    ['Scope', /\b(all|every|some|only|always|none|few)\b/gi],
    ['Attribution', /according to [\p{L}]+(?: [\p{Lu}][\p{L}]+)?/gu],
    [
      'Temporal qualification',
      /\b(currently|previously|temporarily|during the pilot|initially|formerly)\b/gi,
    ],
    ['Conditional language', /\b(if|unless|provided that)\b/gi],
  ];
  for (const [label, re] of cues) {
    const l = before.match(re) ?? [],
      r = after.match(re) ?? [];
    if (l.join('|') !== r.join('|'))
      warn(
        label + ' changed',
        'Explicit cue: ' + (l.join(', ') || 'absent') + ' → ' + (r.join(', ') || 'absent'),
        label === 'Negation' ? 'High' : 'Medium',
      );
  }
  if (annotation) warn('Qualification removed', annotation, 'Medium', 'Fixture annotation');
  return out;
}
export function compare(
  a: Snapshot,
  b: Snapshot,
  session: string,
  human: Record<string, string> = {},
) {
  const groups = align(a, b, human),
    changes: Change[] = [];
  const paired = groups.filter((g) => !g.unresolved && g.left.length === 1 && g.right.length === 1);
  const ranks = (units: Unit[], ids: Set<string>) =>
    new Map(units.filter((u) => ids.has(u.id)).map((u, i) => [u.id, i]));
  const oldRanks = ranks(a.units, new Set(paired.map((g) => g.left[0])));
  const newRanks = ranks(b.units, new Set(paired.map((g) => g.right[0])));
  for (const g of groups) {
    const l = g.left.map((id) => a.units.find((u) => u.id === id)!),
      r = g.right.map((id) => b.units.find((u) => u.id === id)!),
      x = l[0],
      y = r[0];
    function add(
      layer: Layer,
      kind: Kind,
      field: string,
      summary: string,
      before: string,
      after: string,
      risk: Risk = 'Low',
      extra: Partial<Change> = {},
    ) {
      changes.push({
        id: session + '/' + g.id + '/' + layer + '/' + field,
        session,
        group: g.id,
        left: g.left,
        right: g.right,
        layer,
        kind,
        field,
        summary,
        before,
        after,
        risk,
        ...extra,
      });
    }
    if (g.unresolved) {
      add(
        'Structural',
        'Unresolved',
        'identity',
        'Alignment needs review',
        g.left.join(', '),
        g.right.join(', '),
        'Medium',
      );
      continue;
    }
    if (l.length !== 1 || r.length !== 1) {
      const kind: Kind = !x ? 'Added' : !y ? 'Removed' : l.length > 1 ? 'Merged' : 'Split';
      add(
        'Structural',
        kind,
        'membership',
        kind + ' narrative unit' + (kind === 'Merged' || kind === 'Split' ? 's' : ''),
        textOf(l),
        textOf(r),
        'Medium',
      );
      continue;
    }
    if (oldRanks.get(x.id) !== newRanks.get(y.id)) {
      const old = a.units.indexOf(x) + 1,
        next = b.units.indexOf(y) + 1;
      add(
        'Structural',
        'Moved',
        'order',
        y.title + ' moved ' + old + ' → ' + next,
        String(old),
        String(next),
      );
    }
    if (x.planned !== y.planned)
      add(
        'Structural',
        'Modified',
        'planned',
        'Planned narrative time changed',
        clock(x.planned),
        clock(y.planned),
      );
    for (const field of ['title', 'chapter', 'requires'] as const)
      if (JSON.stringify(x[field]) !== JSON.stringify(y[field]))
        add(
          'Structural',
          'Modified',
          field,
          'Changed ' + field,
          String(x[field]),
          String(y[field]),
        );
    if (x.text !== y.text) {
      add('Textual', 'Modified', 'text', 'Rewritten passage', x.text, y.text);
      for (const w of semantic(x.text, y.text, y.annotation))
        add('Semantic', 'Modified', w.category, w.category, x.text, y.text, w.risk, { warning: w });
    }
    for (const id of new Set([...x.refs, ...y.refs].map((ref) => ref.id))) {
      const p = x.refs.find((k) => k.id === id),
        q = y.refs.find((k) => k.id === id);
      const unchanged = p && q && JSON.stringify(p) === JSON.stringify(q);
      if (unchanged && !(q.owner === 'Research' && x.text !== y.text)) continue;
      const kind = !p ? 'Added' : !q ? 'Removed' : 'Modified';
      const label =
        q && !q.available
          ? 'Broken reference'
          : q && q.current !== q.version
            ? 'Stale reference'
            : !p
              ? 'Added reference'
              : !q
                ? 'Removed reference'
                : p.target !== q.target
                  ? 'Changed target'
                  : p.version !== q.version
                    ? 'Changed reference version'
                    : !unchanged
                      ? 'Reference metadata changed'
                      : 'Retained reference · rewritten claim';
      if (label)
        add(
          'References',
          kind,
          id,
          label + ' · ' + (q ?? p)!.label,
          p?.target ?? 'None',
          q?.target ?? 'None',
          q && !q.available ? 'High' : 'Medium',
          { ref: q ?? p },
        );
    }
    if (x.decision !== y.decision)
      add(
        'Decisions',
        'Modified',
        'decision',
        'Editorial disposition changed',
        x.decision,
        y.decision,
        'Medium',
      );
  }
  const promiseGroup = groups.find((g) => g.left.includes(a.payoff)) ?? groups[0];
  if (promiseGroup && (a.promise !== b.promise || a.payoff !== b.payoff))
    changes.push({
      id: session + '/promise',
      session,
      group: promiseGroup.id,
      left: promiseGroup.left,
      right: promiseGroup.right,
      layer: 'References',
      kind: 'Modified',
      field: 'promise',
      summary: 'Opening promise or payoff revised',
      before: a.promise + ' → ' + a.payoff,
      after: b.promise + ' → ' + b.payoff,
      risk: 'Medium',
    });
  return { groups, changes };
}
export function promiseDelta(a: Snapshot, b: Snapshot) {
  const old = a.units.findIndex((u) => u.id === a.payoff),
    next = b.units.findIndex((u) => u.id === b.payoff);
  return next < 0
    ? 'Payoff reference missing'
    : a.promise !== b.promise
      ? 'Promise wording changed'
      : a.payoff !== b.payoff
        ? 'Payoff target changed'
        : old !== next
          ? 'Payoff moved'
          : 'Promise and payoff unchanged';
}

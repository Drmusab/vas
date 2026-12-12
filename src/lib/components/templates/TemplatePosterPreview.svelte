<script lang="ts">
  import type {
    AspectRatio,
    PreviewPresentationKind,
    TemplateDefinition,
    TemplateVersion,
  } from '$lib/templates/models';

  let {
    definition,
    version,
    aspectRatio = '16:9',
    effectiveValues = {},
    compact = false,
  }: {
    definition: TemplateDefinition;
    version: TemplateVersion;
    aspectRatio?: AspectRatio;
    effectiveValues?: Record<string, unknown>;
    compact?: boolean;
  } = $props();

  const PRESENTATION_LABELS: Record<PreviewPresentationKind, string> = {
    'local-parameter-preview': 'Local Parameter Preview',
    'demo-preview': 'Demo Preview',
    poster: 'Poster',
    unavailable: 'Unavailable',
  };

  let accent = $derived(
    typeof effectiveValues.accentColor === 'string' && effectiveValues.accentColor.startsWith('#')
      ? effectiveValues.accentColor
      : typeof effectiveValues.captionAccent === 'string' &&
          effectiveValues.captionAccent.startsWith('#')
        ? effectiveValues.captionAccent
        : '#54CAB8',
  );

  let primaryLine = $derived.by(() => {
    const candidates = [
      effectiveValues.titleText,
      effectiveValues.seriesTitle,
      effectiveValues.headline,
      effectiveValues.captionText,
      effectiveValues.tickerText,
      effectiveValues.badgeText,
      effectiveValues.guestName,
      effectiveValues.quoteText,
    ];
    for (const c of candidates) {
      if (typeof c === 'string' && c.trim()) return c.trim();
    }
    return definition.name;
  });

  let secondaryLine = $derived.by(() => {
    const candidates = [
      effectiveValues.subtitle,
      effectiveValues.roleLabel,
      effectiveValues.subheadline,
      effectiveValues.metricLabel,
      effectiveValues.chapterSubtitle,
      effectiveValues.attribution,
    ];
    for (const c of candidates) {
      if (typeof c === 'string' && c.trim()) return c.trim();
    }
    if (typeof effectiveValues.episodeNumber === 'number') {
      return `Episode ${String(effectiveValues.episodeNumber).padStart(2, '0')} · ${version.versionLabel}`;
    }
    return `${version.engine === 'vas-native' ? 'VAS Native' : version.engine} · ${version.versionLabel}`;
  });

  let isRtl = $derived(
    effectiveValues.textDirection === 'rtl' || /[\u0600-\u06FF]/.test(primaryLine),
  );

  let badgeLabel = $derived(PRESENTATION_LABELS[version.previewPresentation]);
  let isExternalPoster = $derived(version.engine !== 'vas-native');
  let isUnavailable = $derived(version.previewPresentation === 'unavailable');

  // Palette accent variation by template kind
  let bgStop = $derived(
    version.lifecycle === 'deprecated'
      ? '#2b2416'
      : version.lifecycle === 'archived'
        ? '#1d2630'
        : isExternalPoster
          ? '#1e2138'
          : '#0f2d38',
  );
</script>

<div
  class="tpl-poster"
  style="background: linear-gradient(135deg, {bgStop} 0%, #09151e 60%, #102a33 100%);"
>
  {#if isUnavailable}
    <div style="text-align: center; padding: 12px; color: #8da9b7; font-size: 11px;">
      <div style="font-weight: 600; color: #d5eaf0; margin-bottom: 3px;">Preview Unavailable</div>
      <div style="font-size: 10px;">
        {definition.artifactKind === 'project-template-reference'
          ? 'Project Template metadata reference'
          : 'No visual composition preview available'}
      </div>
    </div>
  {:else}
    <svg
      class="tpl-poster-svg"
      viewBox="0 0 320 180"
      role="img"
      aria-label="{definition.name} ({badgeLabel})"
    >
      <defs>
        <linearGradient
          id="tpl-grad-{definition.id}-{compact ? 'c' : 'f'}"
          x1="0"
          y1="0"
          x2="1"
          y2="1"
        >
          <stop offset="0%" stop-color={bgStop} />
          <stop offset="55%" stop-color="#0a1822" />
          <stop offset="100%" stop-color="#11323b" />
        </linearGradient>
      </defs>
      <rect width="320" height="180" fill="url(#tpl-grad-{definition.id}-{compact ? 'c' : 'f'})" />

      <!-- Subtle production grid / safe area guides -->
      <rect
        x="16"
        y="12"
        width="288"
        height="156"
        fill="none"
        stroke="rgba(128, 198, 214, 0.14)"
        stroke-dasharray="4 4"
        rx="4"
      />

      {#if definition.artifactKind === 'caption-template'}
        <!-- Caption Bar Graphic -->
        <rect
          x="26"
          y="108"
          width="268"
          height="46"
          rx="6"
          fill="rgba(7, 20, 29, 0.86)"
          stroke={accent}
          stroke-width="1.5"
        />
        <rect x="26" y="108" width="6" height="46" rx="2" fill={accent} />
        <text
          x={isRtl ? 282 : 42}
          y="129"
          fill="#ebf8fa"
          font-size="11.5"
          font-weight="600"
          text-anchor={isRtl ? 'end' : 'start'}
          direction={isRtl ? 'rtl' : 'ltr'}
        >
          {primaryLine.slice(0, 34)}
        </text>
        <text
          x={isRtl ? 282 : 42}
          y="145"
          fill="#9bc2cf"
          font-size="9"
          text-anchor={isRtl ? 'end' : 'start'}
        >
          {secondaryLine.slice(0, 42)}
        </text>
      {:else if definition.artifactKind === 'scene-composition'}
        <!-- Split Interview Frame -->
        <rect x="24" y="34" width="128" height="110" rx="6" fill="#132c3a" stroke="#2c5366" />
        <rect x="168" y="34" width="128" height="110" rx="6" fill="#14323b" stroke={accent} />
        <circle cx="88" cy="76" r="18" fill="#23485a" />
        <circle cx="232" cy="76" r="18" fill="#234c58" />
        <rect x="36" y="122" width="104" height="14" rx="3" fill="rgba(7,17,24,0.75)" />
        <rect x="180" y="122" width="104" height="14" rx="3" fill="rgba(7,17,24,0.75)" />
        <text x="160" y="164" fill="#d7eff5" font-size="10" text-anchor="middle" font-weight="600">
          {primaryLine.slice(0, 32)}
        </text>
      {:else if definition.id === 'TPL-016' || definition.categoryIds.includes('cat-intro')}
        <!-- Episode Opener Centered Title -->
        <line x1="88" y1="62" x2="232" y2="62" stroke={accent} stroke-width="1.5" opacity="0.8" />
        <text x="160" y="92" fill="#f1fafc" font-size="15" font-weight="700" text-anchor="middle">
          {primaryLine.slice(0, 26)}
        </text>
        <text x="160" y="112" fill={accent} font-size="10" font-weight="600" text-anchor="middle">
          {secondaryLine.slice(0, 36)}
        </text>
        <line x1="112" y1="126" x2="208" y2="126" stroke={accent} stroke-width="1" opacity="0.5" />
      {:else if definition.id === 'TPL-019'}
        <!-- Broadcast Bug Pack -->
        <rect x="234" y="24" width="60" height="22" rx="4" fill="#7d1f2a" stroke="#e45c6b" />
        <text x="264" y="39" fill="#fff0f2" font-size="9.5" font-weight="700" text-anchor="middle">
          LIVE
        </text>
        <rect
          x="26"
          y="122"
          width="110"
          height="32"
          rx="5"
          fill="rgba(8, 22, 32, 0.88)"
          stroke={accent}
        />
        <text x="38" y="142" fill="#ebf8fa" font-size="10.5" font-weight="700">
          {primaryLine.slice(0, 18)}
        </text>
      {:else}
        <!-- Lower Third / Callout / External Poster -->
        <rect
          x="24"
          y="104"
          width="244"
          height="50"
          rx="6"
          fill="rgba(7, 19, 28, 0.88)"
          stroke={isExternalPoster ? '#6c7ba8' : accent}
          stroke-width="1.5"
        />
        <rect
          x="24"
          y="104"
          width="7"
          height="50"
          rx="2"
          fill={isExternalPoster ? '#8c9cd4' : accent}
        />
        <text x="42" y="125" fill="#eff9fb" font-size="12" font-weight="700">
          {primaryLine.slice(0, 30)}
        </text>
        <text x="42" y="142" fill="#9bc2cf" font-size="9.5">
          {secondaryLine.slice(0, 40)}
        </text>
      {/if}

      {#if !compact}
        <text
          x="298"
          y="26"
          fill="rgba(182, 219, 232, 0.78)"
          font-size="8.5"
          font-weight="600"
          text-anchor="end"
        >
          {aspectRatio} · {version.versionLabel}
          {isExternalPoster ? ' · EXTERNAL POSTER ONLY' : ''}
        </text>
      {/if}
    </svg>
  {/if}

  <span class="tpl-poster-badge-tl">{badgeLabel}</span>
  <span class="tpl-poster-dur">{version.durationLabel}</span>
</div>

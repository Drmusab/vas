<script lang="ts">
  import Still from '$lib/components/pre-production/key-moments/Still.svelte';
  import type { Reference, Mark } from '$lib/storyboard/models';
  let {
    reference,
    label,
    marks = [],
    guide = 'None',
    url = '',
    large = false,
  }: {
    reference?: Reference;
    label: string;
    marks?: Mark[];
    guide?: string;
    url?: string;
    large?: boolean;
  } = $props();
  const photos: Record<string, number> = {
    valley: 0,
    interview: 1,
    field: 2,
    mountain: 3,
    sunset: 4,
  };
  let kind = $derived(reference?.kind ?? 'blank');
  const xys = [
    [30, 71],
    [41, 59],
    [51, 64],
    [55, 52],
    [65, 55],
    [73, 44],
    [81, 38],
    [88, 41],
    [94, 31],
    [103, 22],
    [116, 18],
    [122, 12],
  ];
</script>

<div class="sb-frame" class:large role="img" aria-label={label}>
  {#if kind in photos}<Still index={photos[kind]} {label} />
  {:else if kind === 'import' && url}<img src={url} alt={label} />
  {:else}
    <svg
      viewBox="0 0 260 132"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <rect
        width="260"
        height="132"
        fill={kind === 'archive' ? '#c3bda8' : kind === 'plant' ? '#94a4ac' : '#0c2534'}
      />
      {#if kind === 'scatter'}
        <g stroke="#36515e" fill="none"><path d="M18 19V94H126" /></g>
        {#each xys as [x, y]}<circle cx={x - 3} cy={y + 7} r="3" fill="#35dbce" />{/each}
        <g stroke="#dcaf70" fill="#2e3436"
          ><rect x="165" y="19" width="65" height="24" rx="6" />
          <path d="M196 44l-25 21m0-6v6h6m21-21 25 21m0-6v6h-6" fill="none" />
          <rect x="141" y="69" width="48" height="21" rx="5" /><rect
            x="204"
            y="69"
            width="48"
            height="21"
            rx="5"
          /></g
        >
        <g text-anchor="middle" fill="#f0d9ad" font-size="11"
          ><text x="198" y="35">Rainfall?</text><text x="165" y="83">River</text><text
            x="228"
            y="83">Runoff</text
          ></g
        >
        <g fill="#d9e8ec" text-anchor="middle" font-size="10"
          ><text x="72" y="113">Association</text><text x="197" y="113">Possible common cause</text
          ></g
        >
      {:else if kind === 'captions'}
        <rect x="15" y="20" width="230" height="94" rx="7" fill="#152936" stroke="#456170" />
        <text x="24" y="39" fill="#a9c2d3" font-size="10">CAPTION TIMING</text>
        <g fill="#3ad8c2"
          >{#each [8, 17, 12, 22, 31, 15, 7, 4, 3, 8, 16, 24, 19, 13, 23, 9, 5, 17, 12, 8] as h, i}<rect
              x={25 + i * 10.5}
              y={62 - h / 2}
              width="5"
              height={h}
              rx="2"
            />{/each}</g
        >
        <g fill="#264962" stroke="#6196ab"
          ><rect x="25" y="86" width="83" height="18" rx="3" /><rect
            x="117"
            y="86"
            width="112"
            height="18"
            rx="3"
          /></g
        >
        <g fill="#e4f3fa" font-size="10"
          ><text x="32" y="99">Speaker A</text><text x="124" y="99">Speaker B</text></g
        >
        <path d="M113 40v70" stroke="#f6c27c" stroke-width="2" />
      {:else if kind === 'refraction'}
        <rect y="63" width="260" height="69" fill="#17526a" /><path
          d="M0 63h260"
          stroke="#a6e1e6"
        /><path d="M133 10v112" stroke="#78a3ad" stroke-dasharray="4 4" />
        <path d="M64 15l69 48 29 55" fill="none" stroke="#f6cd80" stroke-width="4" />
        <g font-size="12" fill="#ddf2f4"
          ><text x="15" y="51">Air</text><text x="15" y="88">Water</text></g
        >
      {:else if kind === 'trend'}
        <g stroke="#1d4255"
          >{#each [20, 45, 70, 95, 120, 145, 170, 195, 220, 245] as x}<path
              d={'M' + x + ' 0v132'}
            />{/each}{#each [25, 50, 75, 100] as y}<path d={'M0 ' + y + 'h260'} />{/each}</g
        >
        <path
          d="M0 108L32 83 53 88 84 62 107 75 131 53 157 57 179 40 211 48 239 22 260 13V132H0Z"
          fill="#124953"
        /><path
          d="M0 108L32 83 53 88 84 62 107 75 131 53 157 57 179 40 211 48 239 22 260 13"
          fill="none"
          stroke="#62e8d4"
          stroke-width="3"
        /><path
          d="M0 119Q45 93 67 101T127 84T188 68T260 48"
          fill="none"
          stroke="#dca474"
          stroke-width="2"
          stroke-dasharray="5 4"
        />
      {:else if kind === 'map'}
        <rect width="260" height="132" fill="#173a47" />
        {#each [0, 1, 2, 3, 4, 5, 6] as n}<path
            d={'M-20 ' +
              (18 + n * 12) +
              ' Q20 ' +
              (3 + n * 10) +
              ' 54 ' +
              (28 + n * 10) +
              ' T112 ' +
              (29 + n * 9) +
              ' Q164 ' +
              (-18 + n * 13) +
              ' 204 ' +
              (5 + n * 10) +
              ' T284 ' +
              n * 15}
            fill="none"
            stroke={n % 2 ? '#71957d' : '#407876'}
            stroke-width={n % 3 ? 1 : 3}
          />{/each}
        <path
          d="M189 -7Q142 25 143 44T104 74Q74 87 86 97T59 138"
          fill="none"
          stroke="#65c8db"
          stroke-width="5"
        /><circle cx="111" cy="69" r="6" stroke="#b5f5e8" fill="#188c87" /><text
          x="123"
          y="74"
          font-size="11"
          fill="white">Study area</text
        >
      {:else if kind === 'flow'}
        <path d="M41 65H205" stroke="#94d8d3" stroke-dasharray="4 4" />
        {#each ['Rain', 'Runoff', 'River'] as t, i}<g
            transform={'translate(' + (46 + i * 83) + ' 63)'}
            ><circle
              r="26"
              fill={['#16537b', '#195e52', '#54412c'][i]}
              stroke={['#70cfef', '#6bdab6', '#f8bd7d'][i]}
            />{#if i === 0}<path
                d="M-9 -5q0 -7 7 -6q7 -8 13 2q6 8 -2 9h-16q-7 -1 -2 -5m2 12 -3 5m10 -5 -3 5"
                fill="none"
                stroke="white"
                stroke-width="2"
              />{:else if i === 1}<path
                d="M-12 9q13 -23 23 -23q2 20 -13 23Z"
                fill="#69d2ac"
              />{:else}<path
                d="M-13 -7q6 6 13 0t13 0m-26 8q6 6 13 0t13 0m-26 8q6 6 13 0t13 0"
                fill="none"
                stroke="#ffc78e"
                stroke-width="2"
              />{/if}<text y="42" text-anchor="middle" fill="#dcecee" font-size="10">{t}</text></g
          >{/each}
      {:else if kind === 'archive'}
        <circle cx="198" cy="30" r="15" fill="#e1ddcc" /><path
          d="M0 74l50-29 46 23 34-28 57 31 44-33 29 16v78H0Z"
          fill="#939b89"
        /><path d="M0 103l68-12 81 6 111-16v51H0Z" fill="#738172" /><path
          d="M33 66l43-24 44 24v34H33Z"
          fill="#d4cebc"
        /><path d="M27 68l49-30 50 30-11 1-38-21-38 22Z" fill="#595c56" /><path
          d="M60 75h13v25H60zm25 0h18v14H85z"
          fill="#565a52"
        /><path d="M0 117q83-18 142-9t118-9" stroke="#526968" fill="none" stroke-width="6" />
      {:else if kind === 'plant'}
        <path d="M0 94L56 67l44 14 64-33 96 35v49H0Z" fill="#73858b" /><g fill="#374a52"
          ><path d="M0 99l24-12 21 7 15-12 30 12v38H0Zm103-8h55v41h-55Zm70 4h87v37h-87Z" /><path
            d="M54 95l3-60h7l3 60Zm72 2 2-51h7l4 51Zm69 0 4-72h8l4 72Z"
          /></g
        ><g fill="#c8d1ce" opacity=".75"
          >{#each [0, 1, 2, 3, 4] as n}<ellipse
              cx={60 + n * 9}
              cy={32 - n * 4}
              rx={6 + n * 2}
              ry={4 + n}
            /><ellipse cx={203 + n * 9} cy={20 - n * 4} rx={7 + n * 2} ry={4 + n} />{/each}</g
        >
      {:else if kind === 'type'}
        <rect x="16" y="18" width="3" height="95" fill="#69e4c5" /><text
          x="33"
          y="46"
          font-size="10"
          fill="#79daca"
          letter-spacing="2">FIELD NOTES</text
        ><text x="31" y="74" fill="white" font-size="18">What the observation</text><text
          x="31"
          y="96"
          fill="#e9bb83"
          font-size="18">can support</text
        >
      {:else}<path
          d="M20 26v-8h13m193 0h13v8m0 78v9h-13m-193 0H20v-9"
          fill="none"
          stroke="#558693"
          stroke-width="2"
        /><text x="130" y="71" fill="#adc8cf" text-anchor="middle" font-size="13"
          >Composition sketch</text
        >{/if}</svg
    >{/if}
  {#if marks.length || guide !== 'None'}<svg
      class="sb-overlay"
      viewBox="0 0 260 132"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {#if guide === 'Thirds'}<path
          d="M87 0v132m86 -132v132M0 44h260M0 88h260"
          stroke="#ffffff88"
          fill="none"
          stroke-dasharray="4 4"
        />{:else if guide === 'Center'}<path
          d="M130 0v132M0 66h260"
          stroke="#ffffff88"
          stroke-dasharray="4 4"
        />{/if}
      {#each marks as m (m.id)}<g stroke="#ffd279" fill="none" stroke-width="2"
          >{#if m.kind === 'Stroke'}<polyline
              points={m.points?.map(([x, y]) => x + ',' + y).join(' ')}
            />{:else if m.kind === 'Box'}<rect
              x={m.x - 15}
              y={m.y - 10}
              width="30"
              height="20"
            />{:else if m.kind === 'Arrow'}<path
              d={'M' + (m.x - 15) + ' ' + (m.y + 8) + 'l30 -16m-9 0 9 0-3 9'}
            />{:else if m.kind === 'Label'}<text
              fill="white"
              stroke="#172631"
              paint-order="stroke"
              x={m.x}
              y={m.y}
              font-size="12">{m.label}</text
            >{:else}<circle cx={m.x} cy={m.y - 6} r="4" /><path
              d={'M' + (m.x - 8) + ' ' + (m.y + 10) + 'q0 -18 16 0'}
            />{/if}</g
        >{/each}</svg
    >{/if}
</div>

<script lang="ts">
  import { ArrowDownToLine, ArrowLeft, ArrowRight, ArrowUpRight, Bell, Bookmark, Bot, Brain, CalendarDays, Camera, ChartNoAxesCombined, Check, CheckCheck, ChevronDown, ChevronRight, ChevronsLeft, ChevronsRight, CircleHelp, Clapperboard, ClipboardCheck, Clock3, Compass, Copy, Ellipsis, FileText, Film, Flame, FlaskConical, FolderOpen, Globe, Grip, House, Image, LayoutGrid, LayoutList, LayoutPanelTop, Layers, Lightbulb, ListFilter, ListTodo, LoaderCircle, Maximize2, Menu, MessageSquare, Network, PanelLeftClose, PanelRight, Play, Plus, Radio, RefreshCw, ScanLine, Search, Send, Settings, ShieldCheck, SlidersHorizontal, Sparkles, Target, Trash2, Users, Workflow, X } from 'lucide-svelte';
  let { name, size = 16, strokeWidth = 1.7, class: className = '' }: { name: string; size?: number; strokeWidth?: number; class?: string } = $props();
  const icons: Record<string, typeof Lightbulb> = {
    home: House, clapperboard: Clapperboard, bulb: Lightbulb, board: LayoutPanelTop, timeline: ListTodo,
    network: Network, bookmark: Bookmark, flask: FlaskConical, transcript: FileText, layers: Layers,
    scan: ScanLine, workflow: Workflow, file: FileText, camera: Camera, clipboard: ClipboardCheck,
    brain: Brain, search: Search, folder: FolderOpen, film: Film, chart: ChartNoAxesCombined,
    sparkles: Sparkles, calendar: CalendarDays, radio: Radio, target: Target, settings: Settings,
    down: ChevronDown, right: ChevronRight, collapse: ChevronsLeft, expand: ChevronsRight,
    left: ArrowLeft, arrow: ArrowRight, external: ArrowUpRight, bell: Bell, bot: Bot,
    check: Check, checks: CheckCheck, clock: Clock3, compass: Compass, copy: Copy, more: Ellipsis,
    image: Image, video: Film, play: Play, plus: Plus, x: X, menu: Menu, panel: PanelRight,
    grid: LayoutGrid, list: LayoutList, filter: SlidersHorizontal, sort: ListFilter,
    send: Send, refresh: RefreshCw, download: ArrowDownToLine, users: Users, message: MessageSquare,
    flame: Flame, shield: ShieldCheck, warning: CircleHelp, grip: Grip, maximize: Maximize2,
    closeSidebar: PanelLeftClose, trash: Trash2, loading: LoaderCircle, web: Globe
  };
  let Component = $derived(icons[name] ?? FileText);
</script>

<Component {size} {strokeWidth} class={className} aria-hidden="true" />

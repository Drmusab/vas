import { browser } from '$app/environment';
import { cubicOut, cubicIn, cubicInOut, backOut } from 'svelte/easing';
import type { FlyParams, FadeParams, ScaleParams } from 'svelte/transition';
import type { FlipParams } from 'svelte/animate';

/* ===== Semantic Motion Tokens — المصدر الكنسي الوحيد ===== */
export const motion = {
  // المدد
  duration: {
    instant: '80ms',    // تغذية راجعة فورية
    fast: '150ms',      // تمرير، تركيز
    normal: '250ms',    // فتح قوائم، تبديل تبويبات
    slow: '400ms',      // انتقالات مساحات العمل
    deliberate: '600ms' // حركات احتفالية/تأكيدية
  },
  // منحنيات التسهيل
  easing: {
    standard: 'cubic-bezier(0.2, 0, 0, 1)',      // دخول/خروج قياسي
    decelerate: 'cubic-bezier(0, 0, 0.2, 1)',    // دخول العناصر
    accelerate: 'cubic-bezier(0.4, 0, 1, 1)',    // خروج العناصر
    spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)', // ارتداد خفيف
    emphasized: 'cubic-bezier(0.2, 0, 0, 1.2)'   // مبالغة طفيفة
  },
  // المسافات
  distance: {
    micro: '4px',
    small: '8px',
    medium: '16px',
    large: '32px',
    huge: '64px'
  }
} as const;

type Dur = keyof typeof motion.duration;
type Dist = keyof typeof motion.distance;
type Ease = keyof typeof motion.easing;

/* مرايا رقمية مشتقة تلقائيًا من الرموز أعلاه (لا ازدواجية) */
export const motionMs = Object.fromEntries(
  Object.entries(motion.duration).map(([k, v]) => [k, parseInt(v, 10)])
) as Record<Dur, number>;

export const motionPx = Object.fromEntries(
  Object.entries(motion.distance).map(([k, v]) => [k, parseInt(v, 10)])
) as Record<Dist, number>;

/* مكافئات Svelte لمنحنيات CSS */
export const svelteEasing: Record<Ease, (t: number) => number> = {
  standard: cubicInOut,
  decelerate: cubicOut,
  accelerate: cubicIn,
  spring: backOut,
  emphasized: backOut
};

/* احترام تفضيل تقليل الحركة: مدة صفرية = وصول فوري للمعنى نفسه */
export const prefersReducedMotion = (): boolean =>
  browser && matchMedia('(prefers-reduced-motion: reduce)').matches;

export const dur = (ms: number): number => (prefersReducedMotion() ? 0 : ms);

/* ===== اللغة الدلالية: الدخول ≠ الخروج ≠ التحرك ≠ التغذية الراجعة ≠ الاحتفاء =====
   enter  → decelerate/spring فقط (عنصر جديد يستقر في مكانه)
   exit   → accelerate فقط (عنصر يغادر بسرعة ولا يعود)
   move   → standard (عنصر موجود يغيّر موضعه)
   feedback → instant/fast (استجابة فورية لفعل المستخدم)
   celebrate → spring + deliberate (تأكيد/إنجاز) */

export function enterFly(axis: 'x' | 'y' = 'y', dist: Dist = 'small'): FlyParams {
  const px = motionPx[dist];
  return {
    duration: dur(motionMs.normal),
    easing: svelteEasing.decelerate,
    ...(axis === 'x' ? { x: px } : { y: px })
  };
}

export function enterScale(from = 0.96): ScaleParams {
  return { start: from, duration: dur(motionMs.normal), easing: svelteEasing.spring };
}

export function enterFade(): FadeParams {
  return { duration: dur(motionMs.normal), easing: svelteEasing.decelerate };
}

export function exitFly(axis: 'x' | 'y' = 'y', dist: Dist = 'micro'): FlyParams {
  const px = -motionPx[dist];
  return {
    duration: dur(motionMs.fast),
    easing: svelteEasing.accelerate,
    ...(axis === 'x' ? { x: px } : { y: px })
  };
}

export function exitFade(): FadeParams {
  return { duration: dur(motionMs.fast), easing: svelteEasing.accelerate };
}

export function exitScale(to = 0.96): ScaleParams {
  return { start: to, duration: dur(motionMs.fast), easing: svelteEasing.accelerate };
}

export function moveFlip(): FlipParams {
  return { duration: dur(motionMs.normal), easing: svelteEasing.standard };
}

export function celebratePop(): ScaleParams {
  return { start: 0.9, duration: dur(motionMs.deliberate), easing: svelteEasing.spring };
}

/* شorthands للاستخدام داخل style:transition في أي مكوّن */
export const motionStyle = {
  enter: `${motion.duration.normal} ${motion.easing.decelerate}`,
  exit: `${motion.duration.fast} ${motion.easing.accelerate}`,
  move: `${motion.duration.normal} ${motion.easing.standard}`,
  feedback: `${motion.duration.instant} ${motion.easing.standard}`,
  celebrate: `${motion.duration.deliberate} ${motion.easing.spring}`
} as const;

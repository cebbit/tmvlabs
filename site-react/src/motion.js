import { useLayoutEffect, useState, useSyncExternalStore } from 'react';

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
export const canAnimate = () => !document.hidden && !reduced.matches;

export function subscribeMotion(notify) {
  document.addEventListener('visibilitychange', notify);
  reduced.addEventListener('change', notify);
  return () => {
    document.removeEventListener('visibilitychange', notify);
    reduced.removeEventListener('change', notify);
  };
}

// Without a target, page-wide scrolling runs while any content section is in view.
export function useMotion(ref) {
  const allowed = useSyncExternalStore(subscribeMotion, canAnimate);
  const [visible, setVisible] = useState(!ref && !window.IntersectionObserver);
  useLayoutEffect(() => {
    if (!window.IntersectionObserver) return;
    const visibleTargets = new Set();
    const observer = new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) {
        if (isIntersecting) visibleTargets.add(target);
        else visibleTargets.delete(target);
      }
      setVisible(visibleTargets.size > 0);
    });
    if (ref) observer.observe(ref.current);
    else document.querySelectorAll('#root section').forEach(section => observer.observe(section));
    return () => observer.disconnect();
  }, [ref]);
  return allowed && visible;
}

// Lenis schedules two unowned frames at the end of smooth scrolling, even with autoRaf off.
const lenisFrames = new Set();
export function requestLenisFrame(callback) {
  const id = window.requestAnimationFrame(time => {
    lenisFrames.delete(id);
    callback(time);
  });
  lenisFrames.add(id);
  return id;
}

export function cancelLenisFrames() {
  for (const id of lenisFrames) window.cancelAnimationFrame(id);
  lenisFrames.clear();
}

export function watchModalVideo(video) {
  let visible = !window.IntersectionObserver;
  let resume = !reduced.matches;
  let disposed = false;
  function sync() {
    if (disposed) return;
    if (document.hidden || !visible || reduced.matches) {
      if (reduced.matches) resume = false;
      else if (!video.paused && !video.ended) resume = true;
      video.pause();
    } else if (resume) {
      resume = false;
      video.play().catch(error => {
        if (disposed || document.hidden || !visible || reduced.matches || error.name !== 'NotAllowedError') return;
        video.muted = true;
        video.play().catch(() => {});
      });
    }
  }
  const observer = window.IntersectionObserver && new IntersectionObserver(entries => {
    visible = entries[entries.length - 1].isIntersecting;
    sync();
  });
  observer?.observe(video);
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', sync);
  if (!observer) sync();
  return () => {
    disposed = true;
    observer?.disconnect();
    document.removeEventListener('visibilitychange', sync);
    reduced.removeEventListener('change', sync);
    video.pause();
    video.currentTime = 0;
  };
}

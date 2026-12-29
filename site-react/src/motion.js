import { useLayoutEffect, useState, useSyncExternalStore } from 'react';

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const canAnimate = () => !document.hidden && !reduced.matches;

function subscribe(notify) {
  document.addEventListener('visibilitychange', notify);
  reduced.addEventListener('change', notify);
  return () => {
    document.removeEventListener('visibilitychange', notify);
    reduced.removeEventListener('change', notify);
  };
}

// A fixed canvas shares the visibility of the hero, not its own viewport-sized box.
export function useMotion(ref) {
  const allowed = useSyncExternalStore(subscribe, canAnimate);
  const [visible, setVisible] = useState(!ref);
  useLayoutEffect(() => {
    if (!ref?.current || !window.IntersectionObserver) return;
    const observer = new IntersectionObserver(entries => {
      setVisible(entries[entries.length - 1].isIntersecting);
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref]);
  return allowed && visible;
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

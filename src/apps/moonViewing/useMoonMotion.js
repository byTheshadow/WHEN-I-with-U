import { useEffect, useState } from 'react';

export function shouldReduceMoonMotion(intervals) {
  if (intervals.length < 12) return false;
  const sorted=[...intervals].sort((a,b)=>a-b);
  return sorted[Math.floor(sorted.length/2)] > 40;
}

// Sample a short foreground window once. Never keep an animation loop running.
export function useMoonMotion(visible) {
  const [automatic,setAutomatic]=useState(false);
  const [manual,setManual]=useState(null);
  const [system,setSystem]=useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(()=>{
    const media=window.matchMedia('(prefers-reduced-motion: reduce)');
    const change=()=>setSystem(media.matches);
    media.addEventListener('change',change);
    return ()=>media.removeEventListener('change',change);
  },[]);
  useEffect(()=>{
    if (!visible || system || manual !== null) return;
    if ((navigator.deviceMemory && navigator.deviceMemory <= 2) ||
        (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2)) {
      setAutomatic(true);return;
    }
    if (automatic) return;
    let frame, previous, samples=[];
    const sample=stamp=>{
      if(document.hidden) return;
      if(previous != null) samples.push(stamp-previous);
      previous=stamp;
      if(samples.length<24) frame=requestAnimationFrame(sample);
      else setAutomatic(shouldReduceMoonMotion(samples));
    };
    frame=requestAnimationFrame(sample);
    return ()=>cancelAnimationFrame(frame);
  },[visible,system,manual,automatic]);
  return { reduced:system || (manual ?? automatic), system, automatic, setManual };
}
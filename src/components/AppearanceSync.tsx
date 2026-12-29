"use client";
import { useEffect } from "react";
const colors:Record<string,string>={Orange:"#F97316",Red:"#E50914",Purple:"#A855F7",Green:"#10B981",Blue:"#3B82F6"};
export default function AppearanceSync(){
 useEffect(()=>{
  const media=window.matchMedia("(prefers-reduced-motion: reduce)");
  const apply=()=>{
   let saved:Record<string,unknown>={};
   try{saved=JSON.parse(localStorage.getItem("toonplayer_settings")||"{}")||{};}catch{}
   const root=document.documentElement;
   const theme=saved.theme==="AMOLED Black"?"amoled":saved.theme==="Cinematic Dark"?"cinematic":"midnight";
   root.dataset.tpTheme=theme;
   root.dataset.tpReducedMotion=String(media.matches||saved.reduceMotion===true);
   const accent=colors[String(saved.accentColor)]||colors.Red;
   root.style.setProperty("--accent",accent);root.style.setProperty("--accent-secondary",accent);root.style.setProperty("--accent-warm",accent);root.style.setProperty("--accent-glow",accent+"59");
  };
  apply();window.addEventListener("profileUpdated",apply);window.addEventListener("storage",apply);media.addEventListener("change",apply);
  return()=>{window.removeEventListener("profileUpdated",apply);window.removeEventListener("storage",apply);media.removeEventListener("change",apply);};
 },[]);
 return null;
}

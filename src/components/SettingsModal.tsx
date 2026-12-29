"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
export default function SettingsModal({isOpen,onClose}:{isOpen:boolean;onClose:()=>void}) {
    const router=useRouter();
    useEffect(()=>{if(isOpen){onClose();router.push("/settings");}},[isOpen,router,onClose]);
    return null;
}

"use client";

import { motion } from "framer-motion";
import { Github, Twitter, Mail, Shield, Zap, Sparkles, User, Cpu } from "lucide-react";
import Image from "next/image";

const timeline = [
    { year: "2024", title: "ToonPlayer V1.0 Launch", desc: "Early media catalog interface." },
    { year: "2025", title: "Global Aggregator V2.5", desc: "Integrated TMDB API, unified search, and watch context storage." },
    { year: "2025", title: "Interface V3.0", desc: "Developed interaction and browsing components." },
    { year: "2026", title: "Dark Cinema V4.0", desc: "Updated visual design and responsive layouts." },
];

export default function AboutPage() {
    return (
        <div className="min-h-dvh pt-8 sm:pt-12 pb-20 px-4 sm:px-6 md:px-12 bg-bg-main overflow-x-hidden">
            <div className="w-full max-w-6xl mx-auto space-y-28">
                
                {/* Hero Section */}
                <section className="text-center space-y-6">
                    <motion.div
                        initial={{ opacity: 0, scale: 0.5 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.5 }}
                        className="w-24 h-24 mx-auto flex items-center justify-center mb-6"
                    >
                        <Image src="/icon.png" alt="ToonPlayer Icon" width={96} height={96} className="w-full h-full object-contain filter drop-shadow-[0_0_20px_var(--accent-glow)]" />
                    </motion.div>
                    
                    <motion.h1 
                        initial={{ opacity: 0, y: 30 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2 }}
                        className="text-4xl md:text-7xl font-black text-white tracking-tight font-sora leading-tight"
                    >
                        Designed for <br />
                        <span className="bg-clip-text text-transparent bg-gradient-to-r from-accent to-accent-secondary">Cinematic Immersion</span>
                    </motion.h1>
                    
                    <motion.p 
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.3 }}
                        className="text-[var(--text-muted)] text-base md:text-xl max-w-2xl mx-auto font-medium"
                    >
                        Hi, I'm <span className="text-white font-black">Aman Kumar</span>. I design and build media discovery interfaces combining speed, precision, and elegant aesthetics.
                    </motion.p>

                    <motion.div 
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.4 }}
                        className="flex items-center justify-center gap-4 pt-4"
                    >
                        <a href="https://github.com/iamTechieAman" target="_blank" rel="noopener noreferrer" className="p-3.5 bg-bg-card rounded-2xl border border-border-color hover:border-accent/55 hover:shadow-[0_0_20px_var(--accent-glow)] transition-all">
                            <Github className="w-6 h-6 text-white" />
                        </a>
                    </motion.div>
                </section>

                <section className="space-y-4 text-center">
                    <h2 className="text-2xl font-bold text-white">Designed for accessible discovery</h2>
                    <p className="text-zinc-400 max-w-xl mx-auto">Responsive layouts, reduced-motion support, and bounded metadata requests. Actual performance depends on device, network, and catalog availability.</p>
                </section>

                {/* Features Grid */}
                <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {[
                        { 
                            title: "Privacy First Architecture", 
                            desc: "Playback and external source links are unavailable unless a verified licensed provider is configured.",
                            icon: Shield,
                            color: "text-blue-400",
                            bg: "bg-blue-500/10"
                        },
                        { 
                            title: "Responsive Metadata Search",
                            desc: "Bounded metadata requests and caching avoid unnecessary repeat queries.",
                            icon: Zap,
                            color: "text-yellow-400",
                            bg: "bg-yellow-500/10"
                        },
                        { 
                            title: "Unified Search Engine", 
                            desc: "Scan catalog nodes across Movies, TV Series, and Anime simultaneously. Save folders and tracking state on the fly.",
                            icon: Sparkles,
                            color: "text-accent-warm",
                            bg: "bg-accent-warm/10"
                        },
                        { 
                            title: "Framer Motion Springs", 
                            desc: "Lightweight motion responds to user preferences and actual interaction state.",
                            icon: Cpu,
                            color: "text-emerald-400",
                            bg: "bg-emerald-500/10"
                        }
                    ].map((feature, i) => (
                        <motion.div
                            key={feature.title}
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ delay: i * 0.05 }}
                            className="p-8 bg-bg-card/40 rounded-3xl border border-border-color relative group hover:border-accent/30 hover:shadow-[0_8px_30px_-8px_var(--accent-glow)] transition-all duration-[250ms] overflow-hidden"
                        >
                            <div className={`${feature.bg} w-12 h-12 rounded-2xl flex items-center justify-center mb-6`}>
                                <feature.icon className={`w-6 h-6 ${feature.color}`} />
                            </div>
                            <h3 className="text-xl font-bold text-white mb-3 tracking-tight">{feature.title}</h3>
                            <p className="text-[var(--text-muted)] leading-relaxed text-sm font-medium">
                                {feature.desc}
                            </p>
                        </motion.div>
                    ))}
                </section>

                {/* Timeline Section */}
                <section className="space-y-12">
                    <div className="text-center">
                        <h2 className="text-2xl md:text-3xl font-black text-white tracking-tight">Development Timeline</h2>
                        <p className="text-[var(--text-muted)] text-sm mt-2 font-medium">Evolution of ToonPlayer's tech stack and user experience</p>
                    </div>
                    <div className="relative border-l border-border-color ml-4 md:ml-12 space-y-12">
                        {timeline.map((item, i) => (
                            <motion.div 
                                key={item.title}
                                initial={{ opacity: 0, x: -25 }}
                                whileInView={{ opacity: 1, x: 0 }}
                                viewport={{ once: true }}
                                transition={{ delay: i * 0.08 }}
                                className="relative pl-8 md:pl-12 group"
                            >
                                {/* Timeline Dot */}
                                <div className="absolute -left-2.5 top-1.5 w-5 h-5 rounded-full bg-bg-card border-2 border-border-color group-hover:border-accent group-hover:shadow-[0_0_12px_var(--accent-glow)] transition-all duration-[250ms] flex items-center justify-center">
                                    <div className="w-1.5 h-1.5 rounded-full bg-border-color group-hover:bg-accent transition-all" />
                                </div>

                                <div className="space-y-1.5">
                                    <span className="text-xs font-black tracking-widest text-accent uppercase">{item.year}</span>
                                    <h3 className="text-lg font-black text-white tracking-tight">{item.title}</h3>
                                    <p className="text-sm text-[var(--text-muted)] max-w-xl font-medium leading-relaxed">{item.desc}</p>
                                </div>
                            </motion.div>
                        ))}
                    </div>
                </section>

                {/* Tech Stack Bento */}
                <section className="text-center space-y-10">
                    <div>
                        <h2 className="text-2xl md:text-3xl font-black text-white tracking-tight">Architectural Tech Stack</h2>
                        <p className="text-[var(--text-muted)] text-sm mt-2 font-medium">Libraries used for rendering and catalog operations</p>
                    </div>
                    <div className="flex flex-wrap justify-center gap-3 max-w-3xl mx-auto text-xs md:text-sm font-bold">
                        {["Next.js 16", "TypeScript 5", "TailwindCSS v4", "Framer Motion 12",  "Edge Runtime", "Lucide Icons", "Axios Cache", "Clerk Authentication"].map((tech) => (
                            <span key={tech} className="px-5 py-3 bg-bg-card/40 border border-border-color rounded-2xl text-[var(--text-muted)] hover:text-white hover:border-accent/55 hover:shadow-[0_4px_20px_-8px_var(--accent-glow)] transition-all cursor-default">
                                {tech}
                            </span>
                        ))}
                    </div>
                </section>

                {/* Creator & Disclaimer Section */}
                <section className="space-y-12">
                    <div className="bg-bg-card/40 backdrop-blur-md rounded-3xl p-8 md:p-12 border border-border-color relative overflow-hidden group">
                        <div className="absolute top-0 right-0 w-64 h-64 bg-accent/5 blur-[100px] -z-10 group-hover:bg-accent/10 transition-colors duration-[250ms]" />
                        
                        <div className="flex flex-col md:flex-row gap-10 items-center">
                            <div className="w-32 h-32 rounded-full overflow-hidden border-2 border-accent/20 p-1 shrink-0 bg-gradient-to-tr from-bg-card to-bg-main">
                                <div className="w-full h-full rounded-full bg-bg-main flex items-center justify-center">
                                    <User className="w-12 h-12 text-accent" />
                                </div>
                            </div>
                            <div className="space-y-4 text-center md:text-left transition-all">
                                <span className="px-3 py-1 bg-accent/10 text-accent text-[10px] font-black uppercase tracking-widest rounded-full border border-accent/20">Lead Developer</span>
                                <h2 className="text-3xl font-black text-white tracking-tight">Aman Kumar</h2>
                                <p className="text-[var(--text-muted)] leading-relaxed text-sm font-medium max-w-xl">
                                    I am a college student and full-stack engineer passionate about building high-fidelity open-source systems. ToonPlayer is a personal project developed for educational purposes, focusing on catalog architecture and premium UI/UX interfaces.
                                </p>
                            </div>
                        </div>

                        <div className="mt-12 pt-12 border-t border-border-color space-y-6">
                            <div className="flex items-center gap-3 text-accent">
                                <Shield className="w-5 h-5" />
                                <h3 className="text-sm font-black uppercase tracking-widest">Legal Disclaimer</h3>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-xs leading-relaxed text-[var(--text-muted)] font-medium">
                                <p>
                                    ToonPlayer is a <span className="text-white">metadata catalog</span>. Title information is drawn from metadata providers. This product uses the TMDB API but is not endorsed or certified by TMDB.
                                </p>
                                <p>
                                    This platform is a <span className="text-white">personal development project</span>. We do not encourage digital piracy. For concerns about catalog metadata, please use the Contact page.
                                </p>
                            </div>
                        </div>
                    </div>
                </section>

            </div>
        </div>
    );
}

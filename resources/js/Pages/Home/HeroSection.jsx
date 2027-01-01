import React, { useEffect, useRef, useState } from "react";
import { Link, usePage } from "@inertiajs/react";
import { ArrowLeft, ArrowRight, Box, Calendar, Camera, ChevronRight, Layers, Map, Minus, MousePointerClick, Plus, X } from "lucide-react";
import HeroBackground from "./HeroBackground";
import HeroContent from "./HeroContent";
import HeroFooter from "./HeroFooter";
import "../../three900/hero.css";

const panelHead = "font-cormorant text-[26px] md:text-[34px] font-bold leading-none text-[#1a1f2c]";
const eyebrow = "font-montserrat text-[10px] md:text-[11px] font-bold tracking-[2px] uppercase text-[#a5532c]";
const copper =
    "inline-flex items-center justify-center gap-2 h-11 px-4 md:px-5 rounded-full bg-gradient-to-r from-[#b8643c] to-[#994e2e] hover:from-[#994e2e] hover:to-[#7f3f24] text-white text-[11px] md:text-xs font-bold tracking-wider uppercase whitespace-nowrap shadow-[0_4px_18px_rgba(199,121,80,0.4)] transition-colors";
const round =
    "inline-flex items-center justify-center w-11 h-11 rounded-full bg-white/95 border border-[#d6d8e5] text-[#1a1f2c] hover:text-[#a5532c] hover:border-[#c77950] shadow-md transition-colors";

/** The photo background, drifting slightly with the mouse. */
const HeroPhoto = ({ hostRef }) => {
    const [mouse, setMouse] = useState({ x: 0, y: 0 });
    useEffect(() => {
        const host = hostRef.current;
        const move = (e) => {
            const b = host.getBoundingClientRect();
            setMouse({ x: (e.clientX - b.left - b.width / 2) * 0.01, y: (e.clientY - b.top - b.height / 2) * 0.01 });
        };
        const leave = () => setMouse({ x: 0, y: 0 });
        host.addEventListener("mousemove", move);
        host.addEventListener("mouseleave", leave);
        return () => { host.removeEventListener("mousemove", move); host.removeEventListener("mouseleave", leave); };
    }, [hostRef]);
    return <HeroBackground mousePosition={mouse} />;
};

/**
 * Home hero. The photo hero shows first; "Explore in 3D" opens the live model
 * (resources/js/three900) on top of it: building → floor → floor plan → room photo.
 * Nothing 3D is downloaded or drawn until it is asked for.
 */
const HeroSection = () => {
    const { marquee } = usePage()?.props || {};
    const hasMarquee = Boolean(marquee?.is_active && marquee?.text);
    const hostRef = useRef(null);
    const canvasRef = useRef(null);
    const labelsRef = useRef(null);
    const engine = useRef(null);
    const panelRef = useRef(null);
    const [status, setStatus] = useState("photo"); // photo | loading | ready | off
    const [catalog, setCatalog] = useState([]);
    const [rooms, setRooms] = useState({});
    const [s, setS] = useState({ view: "idle", floor: null, home: null, room: null, flat: false });

    const gone = useRef(false);

    useEffect(() => {
        gone.current = false;
        const canvas = canvasRef.current;
        const lost = (e) => {
            e.preventDefault();
            if (gone.current) return;
            setStatus("off");
            setS((p) => ({ ...p, view: "idle" }));
        };
        canvas.addEventListener("webglcontextlost", lost);
        return () => {
            gone.current = true;
            clearTimeout(hover.current);
            building.current = null;
            canvas.removeEventListener("webglcontextlost", lost);
            engine.current?.dispose();
            engine.current = null;
        };
    }, []);

    // Build the model once. Starts when the mouse rests on the button, or on the click itself.
    const building = useRef(null);
    const hover = useRef(0);
    const prepare = () => (building.current ||= (async () => {
        const m = await import("../../three900/experience");
        await new Promise((ok) => setTimeout(ok, 60)); // let the button show its loading state
        if (gone.current) return;
        engine.current = new m.Experience({ canvas: canvasRef.current, labels: labelsRef.current, host: hostRef.current, onChange: setS });
        await engine.current.ready();
        if (gone.current) return;
        if (import.meta.env.DEV) window.__the900 = engine.current;
        setCatalog(m.Experience.catalog());
        setRooms(m.ROOMS);
    })());
    const near = (e) => {
        import("../../three900/experience").catch(() => {});
        clearTimeout(hover.current);
        if (e.pointerType === "mouse") hover.current = setTimeout(() => prepare().catch(() => {}), 120);
    };

    const open3D = async () => {
        clearTimeout(hover.current);
        if (status === "ready") { engine.current.explore(); return; }
        setStatus("loading");
        try {
            await prepare();
            if (gone.current) return;
            setStatus("ready");
            engine.current.explore();
        } catch (err) {
            console.warn("3D view unavailable on this device.", err);
            if (!gone.current) setStatus("off");
        }
    };

    useEffect(() => {
        const key = (e) => {
            if (e.key === "Escape" && s.view !== "idle" && document.body.style.overflow !== "hidden") engine.current?.back();
        };
        window.addEventListener("keydown", key);
        return () => window.removeEventListener("keydown", key);
    }, [s.view]);

    useEffect(() => { panelRef.current?.scrollTo?.(0, 0); }, [s.view, s.floor]);

    const go = engine.current;
    const idle = s.view === "idle";
    const level = catalog.find((f) => f.n === s.floor);
    const photo = s.view === "room" ? rooms[s.room] : null;
    const backTo = { building: "Exit 3D", floor: "All floors", unit: `Floor ${s.floor}`, room: "Floor plan" }[s.view];
    const hint = {
        building: "Drag to look around, scroll to zoom. Click a floor to open it.",
        floor: "Tap a copper residence to see its 3D floor plan.",
        unit: "Drag to turn, scroll to zoom. Click a dot for a photo.",
    }[s.view];

    return (
        <section
            ref={hostRef}
            aria-label="The 900 in 3D"
            data-view={s.view}
            className={`t9-hero ${hasMarquee ? "t9-marquee" : ""} relative w-full h-[100dvh] min-h-[100dvh] overflow-hidden bg-[#1a73b5] shadow-[0_25px_80px_rgba(0,0,0,0.8)] max-w-full`}
        >
            {/* ================= PHOTO HERO ================= */}
            <div inert={idle ? undefined : ""} className={`absolute inset-0 transition-opacity duration-500 ${s.view === "unit" ? "invisible" : ""}`}>
                <HeroPhoto hostRef={hostRef} />
                <div className={`t9-photo-copy relative z-10 flex flex-col justify-between h-full min-h-full px-4 sm:px-6 md:px-10 pb-[84px] sm:pb-4 md:pb-6 transition-all duration-300 ${idle ? "opacity-100" : "opacity-0"} ${
                    hasMarquee
                        ? "pt-[104px] sm:pt-[108px] md:pt-[126px] lg:pt-[128px]"
                        : "pt-[66px] sm:pt-[74px] md:pt-16 lg:pt-20"
                }`}>
                    <div className="flex flex-col w-full">
                        <HeroContent loading={status === "loading"} onNear={near} onAway={() => clearTimeout(hover.current)} onExplore={status === "off" ? null : open3D} />
                        {status === "off" && (
                            <p role="status" className="mt-3 w-fit rounded-full bg-[#111726]/80 px-4 py-2 text-[13px] text-white">3D isn't available on this device. Try the virtual tour instead.</p>
                        )}
                    </div>
                    <HeroFooter />
                </div>
            </div>

            {/* ================= LIVE 3D ================= */}
            <div className={`t9-stage absolute inset-0 z-[12] transition-opacity duration-700 ${idle ? "opacity-0 pointer-events-none" : "opacity-100"}`}>
                <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block" aria-hidden="true" />
                <div ref={labelsRef} className={`absolute inset-0 pointer-events-none overflow-hidden ${idle ? "hidden" : ""}`} />
            </div>

            {/* ================= 3D CONTROLS ================= */}
            {!idle && (
                <>
                    <div className="t9-top absolute z-20 left-3 right-3 sm:left-6 sm:right-6 md:left-10 md:right-10 flex items-center justify-between gap-2 pointer-events-none">
                        <button type="button" onClick={() => go?.back()} className="pointer-events-auto inline-flex items-center gap-2 h-11 pl-3.5 pr-4 rounded-full bg-white/95 border border-[#d6d8e5] text-[#1a1f2c] hover:text-[#a5532c] hover:border-[#c77950] text-[12px] font-bold shadow-md transition-colors">
                            <ArrowLeft className="w-4 h-4 text-[#c77950]" />
                            {backTo}
                        </button>
                        <div className="flex items-center gap-2 pointer-events-auto">
                            {s.view === "unit" && (
                                <div className="flex h-11 p-1 rounded-full bg-white/95 border border-[#d6d8e5] shadow-md" role="group" aria-label="Floor plan view">
                                    {[[false, "3D", Box], [true, "2D", Map]].map(([v, t, Icon]) => (
                                        <button key={t} type="button" aria-pressed={s.flat === v} onClick={() => go?.flat(v)} className={`inline-flex items-center gap-1.5 px-3 rounded-full text-[12px] font-bold transition-colors ${s.flat === v ? "bg-[#a5532c] text-white" : "text-[#1a1f2c]"}`}>
                                            <Icon className="w-3.5 h-3.5" />
                                            {t}
                                        </button>
                                    ))}
                                </div>
                            )}
                            {s.view !== "room" && (
                                <>
                                    <button type="button" aria-label="Zoom in" onClick={() => go?.zoom(1)} className={`${round} max-sm:hidden`}><Plus className="w-4 h-4" /></button>
                                    <button type="button" aria-label="Zoom out" onClick={() => go?.zoom(-1)} className={`${round} max-sm:hidden`}><Minus className="w-4 h-4" /></button>
                                </>
                            )}
                            {s.view !== "building" && (
                                <button type="button" aria-label="Exit 3D view" onClick={() => go?.exit()} className={round}><X className="w-4 h-4" /></button>
                            )}
                        </div>
                    </div>

                    {photo && (
                        <div className="t9-photo absolute inset-0 z-[14] bg-[#111726]">
                            <img key={photo.img} src={photo.img} alt={`${photo.name} at The 900`} className="absolute inset-0 w-full h-full object-cover" />
                        </div>
                    )}

                    <div className="t9-panel absolute z-20 flex flex-col bg-white/95 border border-white shadow-[0_18px_50px_rgba(17,23,38,0.28)]">
                        {s.view === "building" && (
                            <>
                                <p className={eyebrow}>Explore the building</p>
                                <h2 className={`${panelHead} mt-1.5`}>Choose a floor</h2>
                                <div ref={panelRef} className="t9-list mt-3 md:mt-4">
                                    {catalog.map((f) => (
                                        <button key={f.n} type="button" className="t9-row" onClick={() => go?.floor(f.n)} onMouseEnter={() => go?.light(f.n)} onMouseLeave={() => go?.light(null)} onFocus={() => go?.light(f.n)} onBlur={() => go?.light(null)}>
                                            <Layers className="w-4 h-4 text-[#c77950] shrink-0" />
                                            <span className="flex-1 text-left">
                                                <b>Floor {f.n}</b>
                                                <small>{f.homes.length} 3D {f.homes.length === 1 ? "plan" : "plans"}</small>
                                            </span>
                                            <ChevronRight className="w-4 h-4 text-[#c77950] max-md:hidden" />
                                        </button>
                                    ))}
                                </div>
                            </>
                        )}
                        {s.view === "floor" && (
                            <>
                                <p className={eyebrow}>Floor {s.floor}</p>
                                <h2 className={`${panelHead} mt-1.5`}>Choose a residence</h2>
                                <div ref={panelRef} className="t9-list mt-3 md:mt-4">
                                    {level?.homes.map((h) => (
                                        <button key={h.number} type="button" className="t9-row" onClick={() => go?.home(h.number)}>
                                            <span className="flex-1 text-left">
                                                <b>{h.number}</b>
                                                <small>{h.beds}</small>
                                            </span>
                                            <ChevronRight className="w-4 h-4 text-[#c77950] max-md:hidden" />
                                        </button>
                                    ))}
                                </div>
                            </>
                        )}
                        {(s.view === "unit" || s.view === "room") && s.home && (
                            <>
                                <p className={eyebrow}>Residence {s.home.number} · Plan {s.home.plan}</p>
                                <h2 className={`${panelHead} mt-1.5`}>{s.view === "room" ? photo?.name : s.home.label}</h2>
                                <p className="mt-1.5 text-[12px] md:text-[13px] text-[#4b5268]">
                                    {s.view === "room" ? "Photographed at The 900. Finishes and layout vary by residence." : s.home.beds}
                                </p>
                                <div ref={panelRef} className="t9-list t9-rooms mt-3">
                                    {s.home.rooms.map((r) => (
                                        <button key={r.key} type="button" aria-pressed={s.room === r.key} className="t9-row" onClick={() => go?.room(r.key)}>
                                            <Camera className="w-4 h-4 text-[#c77950] shrink-0" />
                                            <b>{r.name}</b>
                                        </button>
                                    ))}
                                </div>
                            </>
                        )}
                        <div className="t9-actions flex md:flex-wrap items-center gap-2 mt-3 md:mt-4">
                            <Link href="/availability" className={`${copper} md:flex-1`}>
                                <span>See availability</span>
                                <ArrowRight className="w-4 h-4" />
                            </Link>
                            <Link href="/Contact#inquiry-section" aria-label="Schedule a tour" className={round} title="Schedule a tour">
                                <Calendar className="w-4 h-4" />
                            </Link>
                        </div>
                        {hint && (
                            <p className="hidden md:flex items-start gap-2 mt-4 pt-3 border-t border-[#e8e9f0] text-[12px] leading-snug text-[#4b5268]">
                                <MousePointerClick className="w-4 h-4 text-[#c77950] shrink-0" />
                                {hint}
                            </p>
                        )}
                    </div>
                </>
            )}
            <p className="sr-only" aria-live="polite">{idle ? "" : hint}</p>
        </section>
    );
};

export default HeroSection;

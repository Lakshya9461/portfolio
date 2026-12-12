"use client";

import { useSyncExternalStore } from "react";

export type Tone = "dark" | "light";
export type Skin = "frost" | "manga";

// Frost is the default skin; manga is the alternate. The switch cycles in this order.
const SKIN_CYCLE: Skin[] = ["frost", "manga"];

type ThemeState = {
    tone: Tone;
    skin: Skin;
};

const TONE_KEY = "theme";
const SKIN_KEY = "skin";

const serverState: ThemeState = { tone: "dark", skin: "frost" };

function readSkin(saved: string | null): Skin {
    // The synthetica skin was retired: a stale stored value lands on the default frost.
    return saved === "manga" ? "manga" : "frost";
}

function readInitialState(): ThemeState {
    if (typeof window === "undefined") return serverState;

    const prefersLight = window.matchMedia?.("(prefers-color-scheme: light)").matches ?? false;
    const savedTone = window.localStorage.getItem(TONE_KEY);
    const tone: Tone = savedTone === "dark" || savedTone === "light"
        ? savedTone
        : prefersLight ? "light" : "dark";

    return { tone, skin: readSkin(window.localStorage.getItem(SKIN_KEY)) };
}

let state = readInitialState();
const listeners = new Set<() => void>();
let switchTimer: ReturnType<typeof window.setTimeout> | undefined;

function prefersReducedMotion() {
    return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

// One-shot visual bridge between skins. A full-viewport veil element sweeps across
// (direction depends on which skin is arriving) while colours cross-fade underneath.
// Decorative only: no layout, no content, removed again right after it plays.
function playThemeTransition(from: ThemeState, to: ThemeState) {
    if (typeof document === "undefined" || prefersReducedMotion()) return;

    const root = document.documentElement;
    root.classList.add("theme-switching");
    if (switchTimer) clearTimeout(switchTimer);
    switchTimer = setTimeout(() => root.classList.remove("theme-switching"), 760);

    root.querySelector(":scope > .skin-veil")?.remove();
    const veil = document.createElement("div");
    veil.className = "skin-veil";
    veil.setAttribute("aria-hidden", "true");
    veil.dataset.kind = from.skin === to.skin ? "tone" : "skin";
    veil.dataset.skinFrom = from.skin;
    veil.dataset.skinTo = to.skin;
    veil.dataset.toneFrom = from.tone;
    veil.dataset.toneTo = to.tone;
    document.body.appendChild(veil);
    setTimeout(() => veil.remove(), 1300);
}

function applyToDocument(next: ThemeState) {
    if (typeof document === "undefined") return;

    const root = document.documentElement;
    root.classList.toggle("dark", next.tone === "dark");
    root.classList.toggle("light", next.tone === "light");
    // The manga skin is the plain state: no skin class.
    root.classList.toggle("theme-frost", next.skin === "frost");
}

// Adopt the persisted theme before hydration so neither skin nor tone flashes.
applyToDocument(state);

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

function getSnapshot() {
    return state;
}

function getServerSnapshot() {
    return serverState;
}

function commit(next: ThemeState) {
    const previous = state;
    state = next;
    applyToDocument(next);
    playThemeTransition(previous, next);
    listeners.forEach((listener) => listener());
}

function persist(key: string, value: string) {
    try {
        window.localStorage.setItem(key, value);
    } catch {
        // Storage can be unavailable (private mode); the in-memory theme still works.
    }
}

export function useTheme() {
    const current = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

    return {
        ...current,

        // Both skins offer a night tone and a snow-day tone, so the tone is always switchable.
        toggleTone() {
            const tone: Tone = state.tone === "dark" ? "light" : "dark";
            commit({ ...state, tone });
            persist(TONE_KEY, tone);
        },

        toggleSkin() {
            const skin: Skin = SKIN_CYCLE[(SKIN_CYCLE.indexOf(state.skin) + 1) % SKIN_CYCLE.length];
            commit({ ...state, skin });
            persist(SKIN_KEY, skin);
        },
    };
}

"use client";

import { useSyncExternalStore } from "react";
import { useAuth } from "@/lib/auth";
import { greetingLine, initials } from "@/lib/greeting";

const noSubscribe = () => () => undefined;
const localHour = () => new Date().getHours();
// The server can't know the visitor's clock: render "evening", then correct it.
const serverHour = () => 18;

/** The hero card's greeting: the signed-in user's name and their local time of day. */
export function HeroGreeting() {
  const { user } = useAuth();
  const hour = useSyncExternalStore(noSubscribe, localHour, serverHour);
  return (
    <p className="truncate text-xl font-extrabold tracking-tight text-slate-900 dark:text-zinc-50 sm:text-2xl">
      {greetingLine(hour, user?.full_name)} <span aria-hidden>👋</span>
    </p>
  );
}

/** The hero card's avatar: the signed-in user's initials, or a plain dot. */
export function HeroAvatar() {
  const { user } = useAuth();
  const letters = initials(user?.full_name);
  return (
    <span
      className="grid h-6 w-6 place-items-center overflow-hidden rounded-full bg-gradient-to-br from-violet-300 to-violet-600 text-[9px] font-bold text-white"
      aria-hidden
    >
      {letters}
    </span>
  );
}

"use client";

import React from "react";
import { Badge } from "@/components/ui/badge";
import { Beer, Clock, AlertCircle } from "lucide-react";
import {
  calculatePickupSlots,
  DEFAULT_STORE_SETTINGS,
  getGermanTodayDate,
  getGermanTodayISODate,
  getWeekdayPlural,
} from "@/lib/openingHours";
import { StoreSettings } from "@/types";

interface StoreStatusCardProps {
  initialSettings?: StoreSettings;
}

export function StoreStatusCard({ initialSettings }: StoreStatusCardProps) {
  const settings = initialSettings ?? DEFAULT_STORE_SETTINGS;
  const slots = calculatePickupSlots(settings, 4);

  const nextSlot = slots[0];
  const dayPlural = getWeekdayPlural(settings.regularDayOfWeek ?? 5);
  const dayPluralCap = dayPlural.charAt(0).toUpperCase() + dayPlural.slice(1);
  const regularHoursText = `${dayPluralCap} ${settings.regularOpenTime || "14:00"} – ${settings.regularCloseTime || "19:00"} Uhr`;

  const todayISO = getGermanTodayISODate();
  const maxDate = getGermanTodayDate();
  maxDate.setDate(maxDate.getDate() + (settings.bannerLookaheadDays ?? 14));
  const maxDateY = maxDate.getFullYear();
  const maxDateM = String(maxDate.getMonth() + 1).padStart(2, "0");
  const maxDateD = String(maxDate.getDate()).padStart(2, "0");
  const maxDateStr = `${maxDateY}-${maxDateM}-${maxDateD}`;

  const upcomingExceptions = (settings.exceptions || [])
    .filter((ex) => ex.date >= todayISO && ex.date <= maxDateStr)
    .sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className={`bg-white border ${nextSlot?.isSpecial ? 'border-accent' : 'border-border'} rounded-none shadow-xs flex flex-col overflow-hidden`}>
      {/* Top Section: Next Sale */}
      <div className="p-4 sm:p-6 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3 sm:gap-4 text-left">
          <div className="size-10 sm:size-12 rounded-none bg-primary text-accent flex items-center justify-center shrink-0 shadow-xs mt-0.5 sm:mt-0">
            <Clock className="size-5 sm:size-6" />
          </div>
          <div className="min-w-0">
            <h3 className="font-heading text-lg sm:text-2xl tracking-wide uppercase text-foreground leading-tight">
              {nextSlot ? (
                <>
                  Nächster Verkauf: <span className="text-accent font-bold">{nextSlot.formattedDate}</span> ({nextSlot.timeRange})
                </>
              ) : (
                `Immer ${regularHoursText}`
              )}
            </h3>
            <p className="text-xs text-muted-foreground mt-1 font-medium leading-normal">
              {nextSlot?.note ? (
                <span className="font-bold text-primary mr-2">
                  ★ {nextSlot.note}
                </span>
              ) : null}
              Handwerksbrauerei Schütte &bull; Zum Siekweg 2, 39343 Rottmersleben
            </p>
          </div>
        </div>
        <div className="hidden sm:block shrink-0">
          <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary bg-muted px-4 py-2.5 rounded-none border border-border">
            <Beer className="size-4 text-accent" />
            Online reservieren & vor Ort abholen
          </span>
        </div>
      </div>

      {/* Bottom Section: Upcoming Exceptions (Only visible if exceptions exist) */}
      {upcomingExceptions.length > 0 && (
        <div className="bg-muted/30 border-t border-border p-4 sm:px-6 sm:py-5">
          <div className="flex items-center gap-2 mb-3">
            <AlertCircle className="size-4 text-accent" />
            <h4 className="font-bold text-sm tracking-wider uppercase text-primary">
              Anstehende Änderungen
            </h4>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {upcomingExceptions.map((ex) => {
              const [ey, em, ed] = ex.date.split("-").map(Number);
              const dateObj = new Date(ey, em - 1, ed);
              const dayStr = dateObj.toLocaleDateString("de-DE", { weekday: "short" }).replace(".", "");
              const dateShort = dateObj.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit" });
              const dateFormatted = `${dayStr}., ${dateShort}`;
              
              let badge = null;
              let timeText = "";
              
              if (ex.type === "closed") {
                badge = <Badge variant="destructive" className="rounded-none text-[10px] uppercase font-bold tracking-wider">Geschlossen</Badge>;
              } else if (ex.type === "special_open") {
                badge = <Badge className="bg-accent text-white rounded-none text-[10px] uppercase font-bold tracking-wider">Sonderöffnung</Badge>;
                timeText = ex.openTime && ex.closeTime ? `${ex.openTime} - ${ex.closeTime} Uhr` : "";
              } else {
                badge = <Badge className="bg-primary text-primary-foreground rounded-none text-[10px] uppercase font-bold tracking-wider">Geänderte Zeit</Badge>;
                timeText = ex.openTime && ex.closeTime ? `${ex.openTime} - ${ex.closeTime} Uhr` : "";
              }

              const details = [timeText, ex.note].filter(Boolean).join(", ");
              
              return (
                <div key={ex.id} className="bg-white border border-border p-3 rounded-none shadow-2xs flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm text-foreground">{dateFormatted}</span>
                    {badge}
                  </div>
                  {details && (
                    <div className="text-xs text-muted-foreground font-medium leading-snug">
                      {details}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export function StoreStatusCardSkeleton() {
  return (
    <div className="bg-card border border-border rounded-none shadow-xs flex flex-col overflow-hidden animate-pulse">
      <div className="p-4 sm:p-6 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3 sm:gap-4 text-left">
          <div className="size-10 sm:size-12 rounded-none bg-primary/10 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0" />
          <div className="min-w-0 space-y-2">
            <div className="h-6 w-64 bg-muted" />
            <div className="h-3 w-80 bg-muted/60" />
          </div>
        </div>
        <div className="hidden sm:block shrink-0">
          <div className="h-9 w-60 bg-muted border border-border" />
        </div>
      </div>
    </div>
  );
}

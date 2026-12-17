"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, CalendarDays, CheckCircle } from "lucide-react";
import { plans, rooms } from "../space-options";

const timeSlots = ["09:00–11:00", "13:00–15:00", "17:00–19:00"];
const storageKey = "knowledge-space-booking-demo-v1";
type Booking = { plan: string; room: string; date: string; time: string };

function localDay(now = new Date()) {
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
}

export function BookingForm({ room, plan }: { room?: string; plan?: string }) {
  const [booking, setBooking] = useState<Booking | null>(null);
  const [minDate, setMinDate] = useState("");
  const [error, setError] = useState("");
  const resultRef = useRef<HTMLHeadingElement>(null);
  const planRef = useRef<HTMLSelectElement>(null);
  const initialRoom = rooms.find(item => item.id === room)?.id ?? rooms[0].id;
  const initialPlan = plans.find(item => item.id === plan)?.id ?? plans[0].id;

  useEffect(() => {
    setMinDate(localDay());
    if (room || plan) return;
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? "null");
      if (saved && rooms.some(item => item.id === saved.room) && plans.some(item => item.id === saved.plan) &&
        timeSlots.includes(saved.time) && typeof saved.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(saved.date)) {
        setBooking(saved);
      }
    } catch { /* Browser storage is optional. */ }
  }, [room, plan]);

  return <section id="booking" className="space-section" aria-labelledby="booking-title">
    <div className="space-glass space-booking">
      <div>
        <span className="space-icon"><CalendarDays size={22} aria-hidden="true" /></span>
        <h2 id="booking-title">预约体验</h2>
        <p>选好区域和时间后，生成一份预约草稿。演示不会提交实际预约。</p>
      </div>
      {booking ? <div className="space-booking-result">
        <h3 ref={resultRef} tabIndex={-1}><CheckCircle size={20} aria-hidden="true" /> 预约草稿已生成</h3>
        <dl>
          <div><dt>会员方案</dt><dd>{plans.find(item => item.id === booking.plan)?.name}</dd></div>
          <div><dt>学习区域</dt><dd>{rooms.find(item => item.id === booking.room)?.name}</dd></div>
          <div><dt>日期</dt><dd>{booking.date}</dd></div>
          <div><dt>时段</dt><dd>{booking.time}</dd></div>
        </dl>
        <button className="space-button space-button-quiet" type="button" onClick={() => {
          setBooking(null);
          try { localStorage.removeItem(storageKey); } catch { /* Browser storage is optional. */ }
          window.requestAnimationFrame(() => planRef.current?.focus());
        }}>再试一次</button>
      </div> : <form className="space-booking-form" onSubmit={event => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const next = { plan: String(data.get("plan")), room: String(data.get("room")), date: String(data.get("date")), time: String(data.get("time")) };
        const now = new Date();
        const today = localDay(now);
        const startHour = Number(next.time.slice(0, 2));
        if (next.date < today || (next.date === today && now.getHours() >= startHour)) {
          setError("请选择还未开始的日期和时段。");
          return;
        }
        setError("");
        setBooking(next);
        try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* Browser storage is optional. */ }
        window.requestAnimationFrame(() => resultRef.current?.focus());
      }}>
        <label>会员方案<select ref={planRef} name="plan" defaultValue={initialPlan}>
          {plans.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>
        <label>学习区域<select name="room" defaultValue={initialRoom}>
          {rooms.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>
        <label>体验日期<input type="date" name="date" min={minDate || undefined} required /></label>
        <label>体验时段<select name="time" defaultValue="" required>
          <option value="" disabled>选择时段</option>
          {timeSlots.map(slot => <option key={slot}>{slot}</option>)}
        </select></label>
        {error && <p className="space-booking-error" role="alert">{error}</p>}
        <button className="space-button" type="submit">生成预约草稿 <ArrowRight size={18} aria-hidden="true" /></button>
      </form>}
    </div>
  </section>;
}

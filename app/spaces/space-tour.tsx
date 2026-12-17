"use client";

import { useState } from "react";
import { ArrowUpRight, BookOpen, Headphones, Users } from "lucide-react";
import { rooms } from "./space-options";

const icons = [BookOpen, Users, Headphones];

export function SpaceTour() {
  const [index, setIndex] = useState(0);
  const room = rooms[index];

  return <section id="tour" className="space-section" aria-labelledby="tour-title">
    <div className="space-section-heading"><h2 id="tour-title">空间导览</h2><p>选一个区域，看看它适合怎样的学习。</p></div>
    <div className="space-tour">
      <div className="space-tour-choices" role="group" aria-label="选择导览区域">
        {rooms.map((item, position) => {
          const Icon = icons[position];
          return <button type="button" key={item.id} className="space-glass space-tour-choice"
            aria-pressed={position === index} aria-controls="space-tour-detail" onClick={() => setIndex(position)}>
            <span className="space-icon"><Icon size={20} aria-hidden="true" /></span>
            <span><strong>{item.name}</strong><small>{item.use}</small></span>
          </button>;
        })}
      </div>
      <article id="space-tour-detail" className="space-glass space-tour-detail">
        <div aria-live="polite">
          <h3>{room.name}</h3><p>{room.detail}</p>
          <ul className="space-tags">{room.features.map(feature => <li key={feature}>{feature}</li>)}</ul>
        </div>
        <a className="space-button space-button-quiet" href={"./?page=membership&room=" + room.id + "#booking"}>
          预约这个区域 <ArrowUpRight size={17} aria-hidden="true" /></a>
      </article>
    </div>
  </section>;
}

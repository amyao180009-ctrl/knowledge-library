import { ArrowDown, Check } from "lucide-react";
import { BookingForm } from "./booking-form";
import { plans } from "../space-options";


export default function MembershipPage() {
  const query = new URLSearchParams(location.search);
  const room = query.get("room") ?? undefined;
  const plan = query.get("plan") ?? undefined;
  return <div className="space-membership">
    <header className="space-membership-intro">
      <h1>会员<span>与预约</span></h1>
      <p>选择合适的使用方式，再试着安排自己的学习时段。</p>
    </header>
    <section className="space-section" aria-labelledby="plans-title">
      <div className="space-section-heading"><h2 id="plans-title">会员方案</h2><p>以下为方案示例。</p></div>
      <div className="space-plans">
        {plans.map(item => <article className={"space-glass space-plan space-plan-" + item.id} key={item.id}>
          <span className="space-plan-period">{item.period}</span>
          <h3>{item.name}</h3>
          <p>{item.description}</p>
          <ul>{item.features.map(feature => <li key={feature}><Check size={17} aria-hidden="true" />{feature}</li>)}</ul>
          <a className="space-button space-button-quiet" href={"./?page=membership&plan=" + item.id + "#booking"}>
            选择{item.name} <ArrowDown size={17} aria-hidden="true" /></a>
        </article>)}
      </div>
    </section>
    <BookingForm room={room} plan={plan} />
  </div>;
}

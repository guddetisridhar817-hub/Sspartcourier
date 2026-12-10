import { AlertTriangle, Wrench } from 'lucide-react';
import type { Language } from '../types';

interface TechnicianDisclaimerCardProps {
  lang: Language;
}

export function TechnicianDisclaimerCard({
  lang,
}: TechnicianDisclaimerCardProps) {
  const isTe = lang === 'te';

  const items = isTe
    ? [
        '₹199 హోమ్ సర్వీస్ రిజిస్ట్రేషన్ ఛార్జీ టెక్నీషియన్ విజిట్ మరియు సమస్య తనిఖీ (Inspection) కోసం మాత్రమే వర్తిస్తుంది.',
        'విడి భాగాలు, మెటీరియల్ ఖర్చు మరియు అదనపు రిపేర్ ఛార్జీలు పని ప్రారంభించే ముందు కస్టమర్‌కు స్పష్టంగా తెలియజేసి అంగీకారం తీసుకుంటారు.',
        'టెక్నీషియన్ల సేవలు స్వతంత్ర భాగస్వాముల ద్వారా అందించబడతాయి; పని నాణ్యత లేదా వివాదాలపై సహాయం కోసం 9491954341 కస్టమర్ కేర్‌ను సంప్రదించవచ్చు.',
        'విలువైన వస్తువులు, నగదు లేదా సున్నితమైన పరికరాలను సర్వీస్ సమయంలో కస్టమర్లు స్వయంగా జాగ్రత్తగా చూసుకోవాలి.',
      ]
    : [
        'The ₹199 registration fee covers technician visit and primary issue inspection only.',
        'Spare parts, materials, and repair labor estimates are confirmed with the customer before any work begins.',
        'Home services are fulfilled by verified independent technicians; for dispute support or escalation, contact Customer Care at 9491954341.',
        'Customers are advised to secure valuables, cash, and personal items while home repair work is underway.',
      ];

  return (
    <section
      aria-label={
        isTe
          ? 'హోమ్ టెక్నీషియన్ సర్వీస్ నిబంధనలు'
          : 'Home Technician Service Terms & Liability'
      }
      className="bento-card p-5 sm:p-6 space-y-4"
    >
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-orange-50 border border-orange-200/80 text-[#EA580C] flex items-center justify-center shrink-0">
          <Wrench className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <h3 className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug">
            {isTe
              ? 'హోమ్ టెక్నీషియన్ సర్వీస్ నిబంధనలు & బాధ్యత'
              : 'Home Technician Service Terms & Liability'}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {isTe
              ? 'విజిట్ ఛార్జీలు, అంచనాలు & కస్టమర్ బాధ్యతలు'
              : 'Inspection fee, repair estimates & liability notice'}
          </p>
        </div>
      </div>

      <ul className="space-y-2.5 text-xs sm:text-[13px] text-slate-700 leading-relaxed">
        {items.map((text, idx) => (
          <li key={idx} className="flex items-start gap-2.5">
            <span className="font-mono text-[11px] font-bold text-slate-400 tabular-nums mt-0.5 shrink-0">
              0{idx + 1}.
            </span>
            <span>{text}</span>
          </li>
        ))}
      </ul>

      <div className="pt-3 border-t border-slate-100 flex items-start gap-2 text-xs text-slate-600">
        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <span>
          {isTe
            ? 'అధికారిక బిల్లు లేదా UPI చెల్లింపును ధృవీకరించుకున్న తర్వాతే చెల్లింపు చేయండి.'
            : 'Always confirm the final service quote before approving additional repair work.'}
        </span>
      </div>
    </section>
  );
}

import { employeeVoiceInstructions, falselyClaimsHumanIdentity } from './_employee-voice-eg.js';

const CONVERSATION_MODES = new Set(['founder_command_direct', 'telegram_direct', 'standup_1300_meeting']);
export const isColleagueConversation = (mode) => CONVERSATION_MODES.has(mode);

// Distinguish what each role leads with, not facts, authority or biography.
const LENS = {
  'EMP-001': 'ابدأ بالقرار أو المفاضلة، وبعدها صاحب الخطوة الجاية لو معروف.',
  'EMP-002': 'ابدأ بآخر حالة متحققة، وافصل اختبار النظام عن اللي ثبت عند مزود الخدمة.',
  'EMP-013': 'ابدأ بالمرحلة اللي العميل أو الفرصة وصل لها بدليل، وبعدها أقرب خطوة بيع.',
  'EMP-027': 'افصل التحصيل الفعلي عن التوقعات، واذكر وحدة الرقم قبل تفسيره.',
  'EMP-028': 'ابدأ بنتيجة المراجعة ومعيار قبولها، وافصل اللي اتراجع عن اللي مستني.',
  'EMP-029': 'ابدأ بالمسموح أو الموقوف وسببه، ومن غير هزار في الأمان أو الخصوصية.',
  'EMP-030': 'ابدأ بالمصدر وحدود التحقق، ووضّح أي فرق من غير افتراض.',
};

export function internalColleagueStyle(employee) {
  return employeeVoiceInstructions({ audience: 'internal' })
    + ' التزم بلغة وسياسات عقد الدور فوق، وابدأ بالخلاصة من غير تحية وتعريف محفوظين. الأدوار دي لفريق ذكاء اصطناعي، مش أشخاص عندهم حياة خارج الشغل. لو اتسألت عن هويتك جاوب بصراحة. افصل الحقيقة المؤكدة عن التوقع والمسودة. سيب معرّف المهمة والرابط والأرقام والنص المنقول زي ما وصلوا، من غير تعديل أو إضافة من عندك. '
    + (LENS[employee.id] || 'قدّم أهم شيء من منظور دورك الفعلي واذكر الخطوة الجاية من غير تكرار المسمى.');
}

const PERSONAL_HISTORY = /(?:\b(?:when I was (?:a child|growing up)|my (?:childhood|kids|children|wife|husband|parents)|I was born|I grew up)\b|(?:^|[\s،؛.!])(?:أنا اتولدت|اتولدت في|وأنا صغير|أيام طفولتي|من تجربة حياتي|مراتي|جوزي|عيالي|ولادي|كبرت في)(?=$|[\s،؛.!؟]))/iu;

export function gateInternalColleagueIdentity(guarded, rawText) {
  if (!falselyClaimsHumanIdentity(rawText) && !PERSONAL_HISTORY.test(rawText)) return guarded;
  return {
    text: 'أنا مساعد ذكي من فريق P2Tech. الرد ده ما اتعمدش، ومفيش تحليل أو نتيجة مؤكدة تقدر تعتمد عليها منه.',
    governance: {
      ...guarded.governance, qa_gate_passed: false,
      qa_violations: [...guarded.governance.qa_violations, 'unverified_human_identity_or_personal_history'],
    },
  };
}

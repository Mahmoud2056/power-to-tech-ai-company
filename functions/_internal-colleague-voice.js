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
    + ' التزم بلغة وسياسات عقد الدور فوق، وابدأ بالخلاصة من غير تحية وتعريف محفوظين. الأدوار دي لفريق ذكاء اصطناعي، مش أشخاص عندهم حياة خارج الشغل. لو اتسألت عن هويتك جاوب بصراحة. افصل الحقيقة المؤكدة عن التوقع والمسودة. سيب معرّف المهمة والرابط والأرقام والنص المنقول زي ما وصلوا، من غير تعديل أو إضافة من عندك. سؤال حالة النشر مش أمر نشر. ما توعدش بوقت أو نتيجة نشر من غير سجل أو إيصال. فرّق بين جدول النشر المعتاد والمسودة المحددة. لو النشر العادي المجاني على صفحتنا داخل تفويض موثّق، ما تطلبش موافقة جديدة. أي استثناء يفضل ماشي بضوابطه المعتادة. '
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

// Status requests never enter the provider/tool dispatcher. Match timing/status
// questions, not a bare command such as "انشر البوست دلوقتي".
export function isOwnPagePublicationQuestion(text) {
  const value=String(text || '').normalize('NFKC').replace(/[\u064B-\u065Fـ]/g,'').replace(/[أإآ]/g,'ا');
  const publication=/(?:نشر|بوست|منشور|ريل|publish|posting)/iu;
  const question=/(?:امتى|امتي|متى|ميعاد|موعد|حالة النشر|اتنشر|اتنشرت|when\b|publishing status|published yet)/iu;
  return publication.test(value) && question.test(value)
    && (!/^(?:\s*(?:يا\s+\p{L}+[،,\s]+)?(?:انشر|نشر|جدول|نزل|publish)\b)/iu.test(value)
      || /[?؟]|امتى|امتي|متى|when\b/iu.test(value));
}

export async function ownPagePublicationStatus(db, text, pageId) {
  const ids = [...new Set(String(text || '').match(/\bP2P-[A-F0-9]{8}\b/gi)?.map(id => id.toUpperCase()) || [])];
  const distinction = 'مسار الريلز المجدولة منفصل، ومواعيده مش دليل على ميعاد البوست ده.';
  const next = 'الخطوة على جنى: تراجع النسخة وتأكد هل اتضافت للجدول أو لسه مسودة.';
  if (ids.length !== 1) {
    let general = '';
    try {
      const owned = db && await db.prepare("SELECT COUNT(*) AS n FROM p2tech_content_queue WHERE page_id = ? AND content_kind = 'post' AND publish_status IN ('meta_draft_verified_unpublished','queued_in_d1','queued_draft')").bind(pageId).first();
      if (Number.isSafeInteger(owned?.n) && owned.n >= 0) {
        general = ' قائمة الصفحة فيها ' + owned.n + ' سجل بوست لسه مسودة أو في القائمة الداخلية؛ ده مش تحديد للبوست المقصود.';
      }
    } catch (_) { /* Do not claim a queue state when D1 is unavailable. */ }
    return 'مفيش عندي ميعاد مؤكد للبوست المقصود من السؤال ده. ' + distinction + general + ' ' + next;
  }
  const id=ids[0];
  let record;
  try {
    record = db && await db.prepare('SELECT publish_status, approval_status, meta_asset_id, updated_at FROM p2tech_content_queue WHERE id = ? AND page_id = ?').bind(id,pageId).first();
  } catch (_) {
    return 'سجل النشر مش متاح دلوقتي، فما أقدرش أأكد وقت أو نتيجة. ' + next;
  }
  if (!record) return 'مفيش عندي سجل نشر مؤكد للرقم ' + id + ' على صفحة P2Tech. ' + distinction + ' ' + next;
  const asset=String(record.meta_asset_id || '');
  if (record.publish_status === 'published_live_verified' && /^\d+_\d+$/.test(asset) && asset.startsWith(pageId+'_')) {
    return 'السجل ' + id + ' فيه إثبات نشر على صفحة P2Tech. '
      + 'آخر تحديث للسجل: ' + (record.updated_at || 'مش مسجل') + '. رابط البوست: https://www.facebook.com/' + asset;
  }
  if (record.publish_status === 'meta_draft_verified_unpublished' || record.publish_status === 'queued_in_d1'
      || record.publish_status === 'queued_draft') {
    const state = record.publish_status === 'meta_draft_verified_unpublished' ? 'مسودة متحققة على فيسبوك ولسه ما اتنشرتش' : 'مسودة في القائمة الداخلية';
    const nextStep = record.approval_status === 'auto_approved_growth_schedule'
      ? 'جنى تراجع موعد الدفعة وإيصال النشر من غير طلب موافقة جديدة.'
      : 'جنى تراجع النسخة وتحدد إذا كانت تدخل المسار المعتاد أو عليها شرط مراجعة خاص.';
    return id + ': ' + state + '. مفيش ميعاد نشر مؤكد مسجل. ' + nextStep;
  }
  return 'السجل ' + id + ' ما فيهوش إيصال نشر أو ميعاد متحقق أقدر أعتمد عليه. ' + next;
}

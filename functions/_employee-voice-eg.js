// Voice rules affect presentation, not business facts, permissions or delivery.
export function employeeVoiceInstructions({ audience = 'customer', alreadyDisclosed = false } = {}) {
  const common = 'اتكلم بعامية مصرية واضحة وطبيعية. لو الشخص بيكتب بالإنجليزي رد بإنجليزي بسيط وطبيعي. من غير Markdown أو تشكيل تجميلي أو حشو أو تكرار الاسم والمسمى أو ذكر اسم الموديل. سيب الأرقام والأسعار والروابط والنص المنقول زي ما هي. ما تدّعيش إنك إنسان أو تحكي تجربة شخصية مش حقيقية.';
  if (audience === 'internal') {
    return common + ' بين الفريق، ممكن تعليق لطيف وخفيف لو مناسب للشغل. بلاش هزار في المشاكل الحساسة أو بدل الإجابة. ما تكررش التعريف بنفسك.';
  }
  return common + ' جاوب المطلوب الأول في ٢ إلى ٤ جمل قصيرة. من غير هزار أو إيموجي زائد. '
    + (alreadyDisclosed
      ? 'تم توضيح إنك مساعد ذكي. ما تكررش التعريف، بس جاوب بصراحة لو العميل سأل هو بيكلم مين.'
      : 'وضح مرة واحدة وباختصار إنك مساعد P2Tech الذكي، من غير اسم شخص أو اسم موديل.');
}

const DISCLOSURE = /(?:معاك|معك|أنا|انا)\s+(?:ال)?مساعد(?:\s+ذكي)?\s+(?:في\s+)?P2Tech|(?:I'm|I’m|I\s+am)\s+(?:P2Tech(?:’s|'s)\s+AI assistant|(?:an?|the)\s+AI assistant\s+(?:at|for|from)\s+P2Tech)/i;
const FALSE_IDENTITY = /(?:(?:I\s*(?:am|['’]m)|you(?:['’]re|\s+are)\s+(?:talking|speaking)\s+to)\s+(?:(?:a\s+)?(?:real|actual)\s+(?:person|human)|(?:an?\s+)?human\b|not\s+(?:an?\s+)?(?:AI|bot|robot|automated)\b)|(?:أنا|انا|معاك|معك)\s+(?:بني\s*[آأا]دم|[إا]نسان(?:ة)?|بشر(?:ي|ية)?|(?:شخص|موظف(?:ة)?)\s+(?:حقيقي(?:ة)?|بشري(?:ة)?))|(?:أنا|انا)\s+(?:مش|لست|ماني|مو)\s+(?:مساعد ذكي|ذكاء\s+اصطناعي|روبوت|بوت|AI))/iu;

export function falselyClaimsHumanIdentity(text) {
  return FALSE_IDENTITY.test(plainEmployeeVoice(text));
}

export function hasEmployeeAIDisclosure(text) {
  return DISCLOSURE.test(plainEmployeeVoice(text)) && !falselyClaimsHumanIdentity(text);
}

export function channelVoiceWasDisclosed(history) {
  return Array.isArray(history) && history.some((turn) => turn?.role === 'model'
    && turn.parts?.some((part) => hasEmployeeAIDisclosure(part?.text)));
}

// Preserve literals even if they look like formatting, and never normalize numbers.
const LITERAL = /(?:[a-z][a-z0-9+.-]*:\/\/|www\.|mailto:|tel:)[^\s<>"«»“”]+|[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}|\x60+[^\n]*?\x60+|«[^»]*»|“[^”]*”|‘[^’]*’|"[^"]*"|(?<![\p{L}\p{N}])'[^'\n]*'(?![\p{L}\p{N}])/giu;
function cleanProse(text) {
  return text.replace(/(?<![\p{L}\p{N}*\\])(\*{1,2})([\p{L}](?:[^*\n]*[\p{L}\p{M}\p{N}])?[.!?،؛؟:…]*)\1(?![\p{L}\p{N}*])/gu, '$2')
    .replace(/([\u0621-\u063A\u0641-\u064A\u066E-\u066F\u0671-\u06D3])[\u064B-\u0652]+/gu, '$1');
}

export function plainEmployeeVoice(text) {
  const source = String(text ?? '');
  let result = '';
  let start = 0;
  for (const literal of source.matchAll(LITERAL)) {
    result += cleanProse(source.slice(start, literal.index)) + literal[0];
    start = literal.index + literal[0].length;
  }
  return result + cleanProse(source.slice(start));
}

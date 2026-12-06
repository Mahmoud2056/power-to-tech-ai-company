(() => {
  const form=document.getElementById('contactForm');
  const out=document.getElementById('contactOut');
  if(!form||!out) return;
  let lastKey='',submissionId='';
  form.addEventListener('submit', async event=>{
    event.preventDefault();
    const button=form.querySelector('button[type=submit]');
    if(button.disabled||!form.reportValidity()) return;
    const en=document.documentElement.lang==='en';
    const f=new FormData(form);
    const fields=['business_name','industry','plan_id','contact_value','city'];
    const payload=Object.fromEntries(fields.map(k=>[k,String(f.get(k)||'').trim()]));
    const campaign=new URLSearchParams(location.search);
    for(const key of ['utm_source','utm_medium','utm_campaign','utm_content']) {
      const value=campaign.get(key);
      if(value && /^[a-z0-9_.-]{1,80}$/i.test(value)) payload[key]=value;
    }
    const referral=campaign.get('ref');
    if(referral && /^[a-z0-9_-]{6,32}$/.test(referral)) payload.referral_code=referral;
    payload.consent=f.get('consent')==='on';
    const key=JSON.stringify(payload);
    if(lastKey!==key){lastKey=key;submissionId=crypto.randomUUID();}
    payload.submission_id=submissionId;
    const label=button.textContent;
    button.disabled=true;
    button.textContent=en?'Submitting…':'جارٍ إرسال الطلب…';
    try {
      const res=await fetch('/api/lead-intake',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
      const data=await res.json();
      if(!res.ok||data.accepted!==true) {
        if(res.status===400){ out.textContent=en?'Check the project name, contact details and consent.':'راجع اسم المشروع وبيانات التواصل والموافقة.'; }
        else { throw Error('not saved'); }
      } else {
        out.textContent=(en?'Request received. Reference: ':'تم استلام طلبك. الرقم المرجعي: ')+data.reference;
        form.reset(); lastKey=''; submissionId='';
      }
    } catch {
      out.textContent=en?'Your request could not be confirmed. Please retry.':'لم نتمكن من تأكيد استلام طلبك. حاول مرة أخرى.';
    } finally {
      out.hidden=false; button.disabled=false; button.textContent=label;
    }
  });
})();

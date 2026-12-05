import {authenticateEmployeeBearer,createEmployeeCapabilityGateway} from '../../_employee-capability-v14.js';

const immutablePreview = /^https:\/\/[a-f0-9]{8,32}\.power-to-tech-ai-company\.pages\.dev$/;
const responseStatus = {ok:200, unauthorized:401, denied:403, invalid_input:400, unavailable:503};
const reply = (status, data) => Response.json(data,{status,headers:{
  'Cache-Control':'private, no-store','Vary':'Authorization','X-Content-Type-Options':'nosniff',
}});
export function createEmployeeCapabilityHandler({clock = Date.now} = {}) {
  return async ({request,env}) => {
    const url = new URL(request.url);
    if (env?.P2TECH_EMPLOYEE_CAPABILITY_V14_MODE !== 'preview_readonly' ||
        !immutablePreview.test(url.origin) || env.CF_PAGES_URL !== url.origin ||
        !/^[a-z0-9][a-z0-9_-]{1,100}$/i.test(env.CF_PAGES_BRANCH || '') || /^(main|master|production)$/i.test(env.CF_PAGES_BRANCH))
      return reply(404,{state:'disabled'});
    if (request.method !== 'GET') return reply(405,{state:'method_not_allowed'});
    const gateway = createEmployeeCapabilityGateway({db:env.DB,clock,
      authenticate:header => authenticateEmployeeBearer(header,env.P2TECH_EMPLOYEE_V14_PREVIEW_KEY_HASHES)});
    const header = request.headers.get('authorization');
    if (env.FOUNDER_AUTH_TOKEN && header === 'Bearer ' + env.FOUNDER_AUTH_TOKEN) return reply(401,{state:'unauthorized'});
    const q = [...url.searchParams.keys()];
    let result;
    if (!q.length) result = await gateway.describe(header);
    else {
      if (q.length > 2 || new Set(q).size !== q.length || !q.includes('tool') || q.some(k => !['tool','days'].includes(k)))
        return reply(400,{state:'invalid_input'});
      const name = url.searchParams.get('tool');
      const days = url.searchParams.get('days');
      const input = days === null ? {} : {days: /^[1-9][0-9]?$/.test(days) ? Number(days) : null};
      result = await gateway.execute(header,{tool:name,input});
    }
    return reply(responseStatus[result.state] || 503,result);
  };
}
export const onRequest = createEmployeeCapabilityHandler();

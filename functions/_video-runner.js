// This is the founder-approved execution repository. Other GitHub repos are source history.
export const VIDEO_RUNNER_REPO = 'engmahmoud2057-netizen/power-to-tech-ai-company';
export const VIDEO_RUNNER_WORKFLOW = 'cloud_video_studio.yml';
export const VIDEO_RUNNER_SCHEDULE_UTC = '07:00 UTC Mon/Wed/Sat';

export async function requestVideoRender(env, send = fetch) {
  if (!env?.GITHUB_WORKFLOW_TOKEN) return 'github_render_token_not_configured';
  const url = `https://api.github.com/repos/${VIDEO_RUNNER_REPO}/actions/workflows/${VIDEO_RUNNER_WORKFLOW}/dispatches`;
  try {
    const response = await send(url, {
      method: 'POST',
      // Manual prevents forwarding the bearer token and works on older compatibility dates.
      redirect: 'manual',
      signal: AbortSignal.timeout(10000),
      headers: {
        Authorization: `Bearer ${env.GITHUB_WORKFLOW_TOKEN}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'P2Tech-Studio',
        'Content-Type': 'application/json',
      },
      // This repo and its Actions logs are public. Do not pass founder/customer messages.
      body: JSON.stringify({ ref: 'main' }),
    });
    return response.ok ? 'render_requested' : `github_dispatch_http_${response.status}`;
  } catch {
    return 'render_request_unconfirmed';
  }
}

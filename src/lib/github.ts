// Fetches repository stats from the GitHub API at build time.
// Failures (offline, rate limit, timeout) return undefined, so the site still builds.
// Set GITHUB_TOKEN to raise the rate limit (the deploy workflow does this).

export interface RepoStats {
  stars: number;
  forks: number;
}

const cache = new Map<string, Promise<RepoStats | undefined>>();

export function getRepoStats(repoUrl: string): Promise<RepoStats | undefined> {
  const match = repoUrl.match(/github\.com\/([^/]+)\/([^/#?]+)/);
  if (!match) return Promise.resolve(undefined);
  const slug = `${match[1]}/${match[2].replace(/\.git$/, "")}`;

  let pending = cache.get(slug);
  if (!pending) {
    pending = fetchStats(slug);
    cache.set(slug, pending);
  }
  return pending;
}

async function fetchStats(slug: string): Promise<RepoStats | undefined> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "portfolio-site-build",
  };
  const token = process.env.GITHUB_TOKEN;
  if (token) headers.Authorization = `Bearer ${token}`;

  try {
    const res = await fetch(`https://api.github.com/repos/${slug}`, {
      headers,
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      console.warn(`[github] ${slug}: HTTP ${res.status}, star count omitted`);
      return undefined;
    }
    const data = (await res.json()) as { stargazers_count?: number; forks_count?: number };
    return { stars: data.stargazers_count ?? 0, forks: data.forks_count ?? 0 };
  } catch (error) {
    console.warn(`[github] ${slug}: ${(error as Error).message}, star count omitted`);
    return undefined;
  }
}

export function formatCount(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k` : String(n);
}

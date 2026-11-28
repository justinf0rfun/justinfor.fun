const CACHE_KEY = "github-contributions:v1";
const ONE_DAY = 24 * 60 * 60 * 1000;
let refreshInFlight;

const CONTRIBUTIONS_QUERY = `
  query Contributions($login: String!) {
    user(login: $login) {
      contributionsCollection {
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              color
              contributionCount
              date
              weekday
            }
          }
        }
      }
    }
  }
`;

const isCount = (value) => Number.isSafeInteger(value) && value >= 0;

function isContributionDay(day) {
  if (typeof day?.color !== "string" || !isCount(day.contributionCount) ||
      !Number.isInteger(day.weekday) || day.weekday < 0 || day.weekday > 6 ||
      typeof day.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day.date)) return false;
  const date = new Date(`${day.date}T00:00:00Z`);
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === day.date;
}

function isContributionCalendar(calendar) {
  return isCount(calendar?.totalContributions) && Array.isArray(calendar.weeks) &&
    calendar.weeks.every(week => Array.isArray(week?.contributionDays) && week.contributionDays.every(isContributionDay));
}

const fetchContributions = async (env) => {
  if (!env.GITHUB_TOKEN) throw new Error("GITHUB_TOKEN is not configured");

  const response = await fetch("https://api.github.com/graphql", {
    method: "POST",
    signal: AbortSignal.timeout(4500),
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      "Content-Type": "application/json",
      "User-Agent": "justinfor.fun",
    },
    body: JSON.stringify({
      query: CONTRIBUTIONS_QUERY,
      variables: { login: env.GITHUB_USERNAME },
    }),
  });

  if (!response.ok) {
    throw new Error(`GitHub GraphQL request failed: ${response.status}`);
  }

  const payload = await response.json();
  const calendar = payload?.data?.user?.contributionsCollection?.contributionCalendar;
  if (payload?.errors?.length || !isContributionCalendar(calendar)) {
    throw new Error(payload?.errors?.[0]?.message ?? "GitHub contribution data is missing or invalid");
  }

  return {
    username: env.GITHUB_USERNAME,
    totalContributions: calendar.totalContributions,
    weeks: calendar.weeks,
    updatedAt: new Date().toISOString(),
  };
};

const refresh = (env) => {
  refreshInFlight ??= (async () => {
    const contributions = await fetchContributions(env);
    try {
      await env.CONTRIBUTIONS.put(CACHE_KEY, JSON.stringify(contributions));
      return { contributions };
    } catch (writeError) {
      console.warn("Unable to write the GitHub contributions cache", writeError);
      return { contributions, writeError };
    }
  })().finally(() => { refreshInFlight = undefined; });
  return refreshInFlight;
};

export const refreshContributions = async (env) => {
  const result = await refresh(env);
  if ("writeError" in result) throw result.writeError;
  return result.contributions;
};

export const getContributions = async (env, context) => {
  let cached;
  try {
    cached = await env.CONTRIBUTIONS.get(CACHE_KEY, "json");
  } catch (error) {
    console.warn("Unable to read the GitHub contributions cache", error);
  }
  const cachedAt = typeof cached?.updatedAt === "string" ? Date.parse(cached.updatedAt) : NaN;
  const age = Date.now() - cachedAt;
  // The cache writer stores the configured login verbatim, including case.
  const matchesLogin = typeof cached?.username === "string" && cached.username === env.GITHUB_USERNAME;
  if (!matchesLogin || !Number.isFinite(age) || age < 0 || !isContributionCalendar(cached)) {
    return (await refresh(env)).contributions;
  }

  if (age > ONE_DAY) context.waitUntil(refreshContributions(env));
  return cached;
};

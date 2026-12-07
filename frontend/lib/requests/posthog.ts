function getProjectId(): string {
  const id = process.env.POSTHOG_PROJECT_ID;
  if (!id) {
    throw new Error(
      "POSTHOG_PROJECT_ID environment variable is not set. " +
        "Set it in .env.local (see .env.example).",
    );
  }
  return id;
}

function getPostHogConfig() {
  const apiKey = process.env.POSTHOG_API_KEY;
  const host =
    process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://app.posthog.com";
  return { apiKey, host };
}

function getHeaders(apiKey: string) {
  return {
    Authorization: `Bearer ${apiKey.trim()}`,
    "Content-Type": "application/json",
    Accept: "application/json",
  };
}

interface PostHogInsight {
  id: number;
  name?: string | null;
}

interface PostHogInsightList {
  results?: PostHogInsight[];
}

interface PostHogSeriesResult {
  days?: string[];
  labels?: string[];
  data?: number[];
}

interface PostHogInsightDetail {
  result?: PostHogSeriesResult[];
}

async function runHogQLQuery(query: string): Promise<unknown[][] | null> {
  const { apiKey, host } = getPostHogConfig();
  if (!apiKey) {
    console.error("PostHog API key is not configured");
    return null;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const res = await fetch(`${host}/api/projects/${getProjectId()}/query/`, {
      method: "POST",
      headers: getHeaders(apiKey),
      body: JSON.stringify({ query: { kind: "HogQLQuery", query } }),
      cache: "no-store",
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!res.ok) {
      const text = await res.text();
      console.error("PostHog HogQL query failed:", {
        status: res.status,
        response: text.substring(0, 300),
      });
      return null;
    }

    const data: { results?: unknown[][] } = await res.json();
    return data.results ?? null;
  } catch (e: unknown) {
    clearTimeout(timeout);
    if ((e as Error).name === "AbortError") {
      console.warn("PostHog HogQL query timed out");
    } else {
      console.error("PostHog HogQL query error:", (e as Error).message);
    }
    return null;
  }
}

// Cache the insights list for the duration of a single request
let insightsListCache: { data: PostHogInsightList; timestamp: number } | null =
  null;
const CACHE_TTL = 5000; // 5 seconds

async function getInsightsList(): Promise<PostHogInsightList | null> {
  if (
    insightsListCache &&
    Date.now() - insightsListCache.timestamp < CACHE_TTL
  ) {
    return insightsListCache.data;
  }

  const { apiKey, host } = getPostHogConfig();
  if (!apiKey) {
    console.error("PostHog API key is not configured");
    return null;
  }

  const headers = getHeaders(apiKey);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const listUrl = `${host}/api/projects/${getProjectId()}/insights/`;
    const listRes = await fetch(listUrl, {
      method: "GET",
      headers,
      cache: "no-store",
      signal: controller.signal,
    });
    clearTimeout(timeout);

    const listText = await listRes.text();
    if (!listRes.ok) {
      console.error("Failed to list insights:", {
        status: listRes.status,
        response: listText.substring(0, 200),
      });
      return null;
    }

    const data = JSON.parse(listText) as PostHogInsightList;
    insightsListCache = { data, timestamp: Date.now() };
    return data;
  } catch (e: unknown) {
    clearTimeout(timeout);
    if ((e as Error).name === "AbortError") {
      console.warn("PostHog insights list request timed out");
    }
    return null;
  }
}

async function fetchInsightByName(
  nameMatch: (insight: PostHogInsight) => boolean | undefined,
  label: string,
): Promise<PostHogInsightDetail | null> {
  const { apiKey, host } = getPostHogConfig();
  if (!apiKey) return null;

  const insights = await getInsightsList();
  if (!insights) return null;

  const matched = insights.results?.find(nameMatch);
  if (!matched) {
    console.warn(`PostHog: "${label}" insight not found — using fallback data`);
    return null;
  }

  const headers = getHeaders(apiKey);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const insightUrl = `${host}/api/projects/${getProjectId()}/insights/${matched.id}/`;
    const insightRes = await fetch(insightUrl, {
      method: "GET",
      headers,
      cache: "no-store",
      signal: controller.signal,
    });
    clearTimeout(timeout);

    const insightText = await insightRes.text();
    if (!insightRes.ok) {
      console.error(`Failed to fetch ${label} insight:`, {
        status: insightRes.status,
        response: insightText.substring(0, 200),
      });
      return null;
    }

    return JSON.parse(insightText) as PostHogInsightDetail;
  } catch (e: unknown) {
    clearTimeout(timeout);
    if ((e as Error).name === "AbortError") {
      console.warn(`PostHog "${label}" insight request timed out`);
    }
    return null;
  }
}

function extractTimeSeries(
  data: PostHogInsightDetail,
): { dates: string[]; values: number[] } | null {
  const result = Array.isArray(data?.result) ? data.result[0] : null;
  const dates: string[] = result?.days ?? result?.labels ?? [];
  const values: number[] = result?.data ?? [];

  if (!dates.length || !values.length) return null;
  if (!values.every((n) => typeof n === "number")) return null;

  return { dates, values };
}

export async function fetchDailyActiveUsers(): Promise<
  { date: string; count: number }[]
> {
  try {
    const rows = await runHogQLQuery(
      `SELECT toString(toStartOfDay(timestamp)) AS date,
              count(distinct distinct_id) AS active_users
       FROM events
       WHERE event = '$pageview'
         AND timestamp >= today() - INTERVAL 90 DAY
       GROUP BY date
       ORDER BY date ASC`,
    );
    if (!rows) return [];

    return rows.map((row) => ({
      date: (row[0] as string).split(" ")[0],
      count: row[1] as number,
    }));
  } catch (e: unknown) {
    console.error("PostHog Fetch Error (DAU):", (e as Error).message);
    return [];
  }
}

export async function fetchWeeklyActiveUsers(): Promise<
  { date: string; count: number }[]
> {
  try {
    const data = await fetchInsightByName(
      (insight: PostHogInsight) =>
        insight.name?.toLowerCase().includes("weekly active users") ||
        insight.name?.toLowerCase().includes("wau"),
      "WAU",
    );
    if (!data) return [];

    const series = extractTimeSeries(data);
    if (!series) return [];

    return series.dates.map((date, i) => ({ date, count: series.values[i] }));
  } catch (e: unknown) {
    console.error("PostHog Fetch Error (WAU):", (e as Error).message);
    return [];
  }
}

export async function fetchUniquePageview(): Promise<
  { date: string; count: number }[]
> {
  try {
    const rows = await runHogQLQuery(
      `SELECT toString(toStartOfDay(timestamp)) AS date, count(DISTINCT distinct_id) AS pageviews
       FROM events
       WHERE event = '$pageview'
         AND timestamp >= today() - INTERVAL 90 DAY
       GROUP BY date
       ORDER BY date ASC`,
    );
    if (!rows) return [];

    return rows.map((row) => ({
      date: (row[0] as string).split(" ")[0],
      count: row[1] as number,
    }));
  } catch (e: unknown) {
    console.error("PostHog Fetch Error (pageviews):", (e as Error).message);
    return [];
  }
}

export async function fetchWeeklyNewUsers(): Promise<
  { date: string; count: number }[]
> {
  try {
    const data = await fetchInsightByName(
      (insight: PostHogInsight) =>
        insight.name?.toLowerCase().includes("growth accounting"),
      "new users",
    );
    if (!data) return [];

    const series = extractTimeSeries(data);
    if (!series) return [];

    return series.dates.map((date, i) => ({ date, count: series.values[i] }));
  } catch (e: unknown) {
    console.error("PostHog Fetch Error (new users):", (e as Error).message);
    return [];
  }
}

export async function fetchLessonScrollDepth(
  dropletId: number,
  lessonIds: number[],
): Promise<Map<number, Map<number, number>>> {
  if (lessonIds.length === 0) return new Map();
  // The ids are pasted into the HogQL text below, so only safe integers may
  // get that far (ODY-509). Anything else is a caller bug: refuse, don't query.
  if (![dropletId, ...lessonIds].every((n) => Number.isSafeInteger(n))) {
    console.error("PostHog scroll depth: refusing non-integer ids");
    return new Map();
  }
  try {
    const rows = await runHogQLQuery(
      `SELECT
         JSONExtractInt(properties, 'lesson_id') AS lesson_id,
         JSONExtractInt(properties, 'percent') AS pct,
         count(DISTINCT distinct_id) AS users
       FROM events
       WHERE event = 'lesson_scroll_depth'
         AND JSONExtractInt(properties, 'droplet_id') = ${dropletId}
         AND JSONExtractInt(properties, 'lesson_id') IN (${lessonIds.join(", ")})
       GROUP BY lesson_id, pct`,
    );
    if (!rows) return new Map();

    const result = new Map<number, Map<number, number>>();
    for (const [lessonId, pct, users] of rows as [number, number, number][]) {
      if (!result.has(lessonId)) result.set(lessonId, new Map());
      result.get(lessonId)!.set(pct, users);
    }
    return result;
  } catch (e: unknown) {
    console.error(
      "PostHog Fetch Error (scroll depth):",
      e instanceof Error ? e.message : e,
    );
    return new Map();
  }
}

export async function fetchAvgSessionDuration(): Promise<
  { date: string; duration: number }[]
> {
  try {
    // Compute avg session duration per day by measuring the span of each
    // session (first to last event) then averaging across sessions per day.
    const rows = await runHogQLQuery(
      `SELECT toString(toStartOfDay(min_ts)) AS date,
              round(avg(session_secs) / 60, 1) AS avg_min
       FROM (
         SELECT properties.$session_id AS sid,
                min(timestamp) AS min_ts,
                dateDiff('second', min(timestamp), max(timestamp)) AS session_secs
         FROM events
         WHERE timestamp >= today() - INTERVAL 90 DAY
           AND properties.$session_id IS NOT NULL
         GROUP BY sid
         HAVING session_secs > 0
       )
       GROUP BY date
       ORDER BY date ASC`,
    );
    if (!rows) return [];

    return rows.map((row) => ({
      date: (row[0] as string).split(" ")[0],
      duration: row[1] as number,
    }));
  } catch (e: unknown) {
    console.error(
      "PostHog Fetch Error (session duration):",
      (e as Error).message,
    );
    return [];
  }
}

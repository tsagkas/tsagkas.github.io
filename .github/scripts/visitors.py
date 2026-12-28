"""Save visitor totals, per-country counts and a timeline for each time window."""
import datetime
import json
import os
import pathlib
import re

OUT = pathlib.Path("assets/data/visitors.json")
FIRST_DAY = datetime.date(2020, 1, 1)
PROJECTS = ["afa", "affgrasp", "click2grasp", "pvrobo", "te", "vl-fields", "w2vla"]  # folders in this repo


def month_back(day, months):
    index = day.year * 12 + day.month - 1 - months
    return datetime.date(index // 12, index % 12 + 1, 1)


def timeline(found, start, today, monthly):
    """GA leaves out empty days and months, so fill them with zeros."""
    points, day = [], start
    while day <= today:
        key = day.strftime("%Y%m" if monthly else "%Y%m%d")
        points.append([day.strftime("%b %Y" if monthly else "%d %b"), found.get(key, 0)])
        day = month_back(day, -1) if monthly else day + datetime.timedelta(days=1)
    return points


def build(report, today):
    """report(start, dimension, metrics) returns rows as (dimension value, [metric values])."""
    windows = {}
    for name, start in (
        ("7d", today - datetime.timedelta(days=6)),
        ("30d", today - datetime.timedelta(days=29)),
        ("12m", month_back(today, 11)),
        ("all", FIRST_DAY),
    ):
        monthly = name in ("12m", "all")
        totals = report(start, None, ["activeUsers", "screenPageViews"])
        visitors, views = totals[0][1] if totals else (0, 0)
        countries = {
            code: values[0]
            for code, values in report(start, "countryId", ["activeUsers"])
            if re.fullmatch(r"[A-Z]{2}", code)  # skips "(not set)"
        }
        found = {k: v[0] for k, v in report(start, "yearMonth" if monthly else "date", ["activeUsers"])}
        first = start
        if name == "all":  # begin the timeline at the first month with visits
            first = datetime.datetime.strptime(min(found), "%Y%m").date() if found else today.replace(day=1)
        pages = dict.fromkeys(PROJECTS, 0)
        for path, values in report(start, "pagePath", ["screenPageViews"]):
            folder = path.strip("/").split("/")[0]
            if folder in pages:
                pages[folder] += values[0]
        windows[name] = {
            "visitors": visitors,
            "views": views,
            "countries": countries,
            "pages": pages,
            "series": timeline(found, first, today, monthly),
        }
    return windows


def main():
    from google.auth.transport.requests import AuthorizedSession
    from google.oauth2 import service_account

    credentials = service_account.Credentials.from_service_account_info(
        json.loads(os.environ["GA_SERVICE_ACCOUNT"]),
        scopes=["https://www.googleapis.com/auth/analytics.readonly"],
    )
    session = AuthorizedSession(credentials)
    url = "https://analyticsdata.googleapis.com/v1beta/properties/%s:runReport" % os.environ["GA_PROPERTY_ID"]
    today = datetime.date.today()

    def report(start, dimension, metrics):
        body = {
            "dateRanges": [{"startDate": start.isoformat(), "endDate": "today"}],
            "metrics": [{"name": m} for m in metrics],
            "limit": 10000,
        }
        if dimension:
            body["dimensions"] = [{"name": dimension}]
        response = session.post(url, json=body, timeout=60)
        response.raise_for_status()
        return [
            (
                row["dimensionValues"][0]["value"] if dimension else None,
                [int(v["value"]) for v in row["metricValues"]],
            )
            for row in response.json().get("rows", [])
        ]

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({"updated": today.strftime("%d %b %Y"), "windows": build(report, today)}) + "\n")


if __name__ == "__main__":
    main()

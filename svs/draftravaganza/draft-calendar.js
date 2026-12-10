(() => {
  "use strict";

  const dates = document.getElementById("draft-dates");
  const next = document.getElementById("next-draft");
  if (!dates || !next) return;

  const now = new Date();
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(now);
  const part = type => today.find(p => p.type === type).value;
  const easternDay = [part("year"), part("month"), part("day")].join("-");
  const isoDay = date => date.toISOString().slice(0, 10);
  const draftDate = year => {
    const first = new Date(Date.UTC(year, 8, 1));
    // First Monday of September, minus two days; some dates fall in August.
    first.setUTCDate(1 + (8 - first.getUTCDay()) % 7 - 2);
    return first;
  };

  let year = Number(part("year"));
  if (isoDay(draftDate(year)) < easternDay) year++;
  const list = Array.from({length: 20}, (_, i) => draftDate(year + i));
  const formatter = new Intl.DateTimeFormat("en-US", {
    weekday: "long", month: "long", day: "numeric", timeZone: "UTC"
  });
  next.textContent = formatter.format(list[0]);
  dates.innerHTML = list.map(date =>
    '<tr><td>' + date.getUTCFullYear() + '</td><td><time datetime="' + isoDay(date) + '">'
      + formatter.format(date) + '</time></td></tr>'
  ).join("");

  const download = document.getElementById("draft-calendar-download");
  const action = document.getElementById("draft-calendar-action");
  const help = document.getElementById("draft-calendar-help");
  if (!download || !action || !help || !URL.createObjectURL) return;

  // Use calendar dates rather than UTC midnights so they stay all-day in every zone.
  const compactDay = date => isoDay(date).replace(/-/g, "");
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const events = list.flatMap(date => {
    const end = new Date(date);
    end.setUTCDate(end.getUTCDate() + 1);
    return [
      "BEGIN:VEVENT",
      "UID:svs-draftravaganza-" + date.getUTCFullYear() + "@schultzwithac.com",
      "DTSTAMP:" + stamp,
      "DTSTART;VALUE=DATE:" + compactDay(date),
      "DTEND;VALUE=DATE:" + compactDay(end),
      "SUMMARY:SvS Draftravaganza",
      "DESCRIPTION:Traditional draft date. Check the SvS site for changes.",
      "URL:https://schultzwithac.com/svs/draftravaganza/#draft-date",
      "END:VEVENT"
    ];
  });
  const calendar = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Schloss von Schultz//Draftravaganza//EN",
    "CALSCALE:GREGORIAN",
    ...events,
    "END:VCALENDAR",
    ""
  ].join("\r\n");
  download.download = "svs-draftravaganza-" + year + "-" + (year + list.length - 1) + ".ics";
  download.href = URL.createObjectURL(new Blob([calendar], {type: "text/calendar;charset=utf-8"}));
  action.hidden = help.hidden = false;
})();

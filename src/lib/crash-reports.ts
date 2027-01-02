// Can a buyer find the police report of a crash by VIN? For /accident-check, the llms files and the blog writer. On CRASH_REPORTS_CHECKED we read what
// these states say about their crash reports: Arkansas, Georgia, Indiana, Louisiana, Maine, Massachusetts, Michigan, Missouri, Nebraska, North
// Carolina, North Dakota, Ohio, Pennsylvania, South Dakota, Tennessee, Utah, Virginia, Wisconsin. Not clear from their pages, so never named:
// Alabama, Colorado, Florida, Illinois, Iowa, Kentucky, Mississippi, New York, Oklahoma, Texas, Wyoming. Read them again once a year.

export const CRASH_REPORTS_CHECKED = '2027-01-02';
const STATES_READ = 18;

export const CRASH_REPORT_ANSWER =
  `In one state, yes. We read what ${STATES_READ} states say about their crash reports in January 2027, and only Arkansas lets you search them by VIN alone. ` +
  'In the others, the VIN is not enough: most of them want a name, the date of the crash, or the number of the report.';

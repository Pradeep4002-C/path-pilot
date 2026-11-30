import PropTypes from "prop-types";
import { resumeColors, safeProjectLink } from "../../lib/resumeDraft.js";

function documentSection(title, content) {
  if (!content) return null;
  return <section className="resume-document-section"><h2>{title}</h2>{content}</section>;
}

function documentEntries(entries, fields) {
  const filled = entries.filter((entry) => Object.values(entry).some((value) => value.trim()));
  if (!filled.length) return null;
  return <div className="resume-document-entries">{filled.map((entry, index) => {
    const [heading, detail, meta, description, link] = fields.map((field) => field ? entry[field] : undefined);
    const href = safeProjectLink(link);
    return <div className="resume-document-entry" key={index}>
      <div className="resume-document-entry-heading">{heading && <h3>{heading}</h3>}{meta && <span>{meta}</span>}</div>
      {detail && <p>{detail}</p>}
      {description && <p>{description}</p>}
      {href && <a href={href} target="_blank" rel="noreferrer">{href}</a>}
    </div>;
  })}</div>;
}

export default function ResumeDocument({ data, template, theme, font, printable = false }) {
  const { personalInfo, summary, skills, experience, education, projects } = data;
  const contacts = [personalInfo.email, personalInfo.phone, personalInfo.location].filter(Boolean);
  const links = [personalInfo.linkedin, personalInfo.portfolio].filter(Boolean);
  const color = resumeColors.find(([value]) => value === theme)?.[2] || resumeColors[0][2];
  const body = [
    documentSection("Summary", summary.trim() && <p>{summary}</p>),
    documentSection("Skills", skills.length > 0 && <p>{skills.join(" · ")}</p>),
    documentSection("Experience", documentEntries(experience, ["title", "company", "duration", "description"])),
    documentSection("Education", documentEntries(education, ["degree", "institution", "year", "gpa"])),
    documentSection("Projects", documentEntries(projects, ["name", "technologies", null, "description", "link"])),
  ];

  return <article aria-label="Resume document" className={`resume-document${printable ? " resume-print-active" : ""}`}
    data-template={template} style={{ "--resume-ink": color, fontFamily: font }}>
    <header className="resume-document-header">
      <div className="resume-document-name">{personalInfo.name.trim() || (!printable && "Your name")}</div>
      {contacts.length > 0 && <p>{contacts.join(" · ")}</p>}
      {links.length > 0 && <div className="resume-document-links">{links.map((value, index) => {
        const href = safeProjectLink(value);
        return href ? <a key={index} href={href} target="_blank" rel="noreferrer">{value}</a> : <span key={index}>{value}</span>;
      })}</div>}
    </header>
    <div className="resume-document-content">{body.some(Boolean) ?
      body.map((section, index) => section && <div key={index}>{section}</div>) :
      <p className="resume-document-empty">{!printable && "Add a summary, skills, experience, education or projects to start building your resume."}</p>}</div>
  </article>;
}
ResumeDocument.propTypes = {
  data: PropTypes.shape({
    personalInfo: PropTypes.shape({ name: PropTypes.string, email: PropTypes.string, phone: PropTypes.string,
      location: PropTypes.string, linkedin: PropTypes.string, portfolio: PropTypes.string }).isRequired,
    summary: PropTypes.string.isRequired, skills: PropTypes.arrayOf(PropTypes.string).isRequired,
    experience: PropTypes.arrayOf(PropTypes.object).isRequired, education: PropTypes.arrayOf(PropTypes.object).isRequired,
    projects: PropTypes.arrayOf(PropTypes.object).isRequired,
  }).isRequired,
  template: PropTypes.string.isRequired, theme: PropTypes.string.isRequired, font: PropTypes.string.isRequired, printable: PropTypes.bool,
};

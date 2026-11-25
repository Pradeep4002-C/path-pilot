import PropTypes from "prop-types";
const EducationItem = ({ edu, accent }) => (
  <div className="mb-3">
    <div className="flex justify-between items-start">
      <div>
        <h3 className="font-semibold">{edu.degree}</h3>
        <p className={`${accent.split(' ')[0]}`}>{edu.institution}</p>
      </div>
      <div className="text-right text-sm">
        <div>{edu.year}</div>
        {edu.gpa && <div>GPA: {edu.gpa}</div>}
      </div>
    </div>
  </div>
);

EducationItem.propTypes = { edu: PropTypes.shape({ degree: PropTypes.string, institution: PropTypes.string, year: PropTypes.string, gpa: PropTypes.string }).isRequired, accent: PropTypes.string.isRequired };

export default EducationItem;

import PropTypes from "prop-types";
import { safeProjectLink } from "../lib/resumeDraft.js";
const ProjectItem = ({ project, accent }) => (
  <div className="mb-4">
    <div className="flex justify-between items-start mb-1">
      <h3 className="font-semibold">{project.name}</h3>
      {safeProjectLink(project.link) && (
        <a href={safeProjectLink(project.link)} className={`text-sm ${accent.split(' ')[0]} hover:underline`} target="_blank" rel="noopener noreferrer">
          View Project
        </a>
      )}
    </div>
    <p className="text-sm text-gray-600 mb-1">{project.technologies}</p>
    <p className="text-sm leading-relaxed">{project.description}</p>
  </div>
);

ProjectItem.propTypes = { project: PropTypes.shape({ name: PropTypes.string, link: PropTypes.string, technologies: PropTypes.string, description: PropTypes.string }).isRequired, accent: PropTypes.string.isRequired };

export default ProjectItem;

import { getDb } from './database.ts';

export interface TaxonomySeed {
  canonicalName: string;
  category:
    | 'Programming Languages'
    | 'Frameworks & Libraries'
    | 'Databases'
    | 'Cloud Platforms'
    | 'Developer Tools'
    | 'Analytical Skills'
    | 'Communication Skills'
    | 'Leadership Skills'
    | 'Domain Skills';
  aliases: string[];
}

export const SKILL_TAXONOMY_SEED: TaxonomySeed[] = [
  // Programming Languages
  { canonicalName: 'Python', category: 'Programming Languages', aliases: ['python3', 'py'] },
  { canonicalName: 'JavaScript', category: 'Programming Languages', aliases: ['js', 'ecmascript', 'es6'] },
  { canonicalName: 'TypeScript', category: 'Programming Languages', aliases: ['ts'] },
  { canonicalName: 'Java', category: 'Programming Languages', aliases: ['jdk', 'jvm'] },
  { canonicalName: 'C++', category: 'Programming Languages', aliases: ['cpp'] },
  { canonicalName: 'C#', category: 'Programming Languages', aliases: ['csharp', '.net'] },
  { canonicalName: 'Go', category: 'Programming Languages', aliases: ['golang'] },
  { canonicalName: 'SQL', category: 'Programming Languages', aliases: ['t-sql', 'pl/sql'] },
  { canonicalName: 'HTML', category: 'Programming Languages', aliases: ['html5'] },
  { canonicalName: 'CSS', category: 'Programming Languages', aliases: ['css3', 'scss', 'sass'] },
  { canonicalName: 'R', category: 'Programming Languages', aliases: ['r-lang', 'rstudio'] },
  { canonicalName: 'Bash', category: 'Programming Languages', aliases: ['shell', 'shell scripting'] },

  // Frameworks & Libraries
  { canonicalName: 'React', category: 'Frameworks & Libraries', aliases: ['reactjs', 'react.js'] },
  { canonicalName: 'Next.js', category: 'Frameworks & Libraries', aliases: ['nextjs'] },
  { canonicalName: 'Node.js', category: 'Frameworks & Libraries', aliases: ['nodejs', 'node'] },
  { canonicalName: 'Express.js', category: 'Frameworks & Libraries', aliases: ['express', 'expressjs'] },
  { canonicalName: 'FastAPI', category: 'Frameworks & Libraries', aliases: ['fast api'] },
  { canonicalName: 'Django', category: 'Frameworks & Libraries', aliases: [] },
  { canonicalName: 'Flask', category: 'Frameworks & Libraries', aliases: [] },
  { canonicalName: 'Spring Boot', category: 'Frameworks & Libraries', aliases: ['spring', 'spring framework', 'spring mvc'] },
  { canonicalName: 'Hibernate', category: 'Frameworks & Libraries', aliases: ['jpa', 'spring data jpa'] },
  { canonicalName: 'Tailwind CSS', category: 'Frameworks & Libraries', aliases: ['tailwindcss', 'tailwind'] },
  { canonicalName: 'Angular', category: 'Frameworks & Libraries', aliases: ['angularjs'] },
  { canonicalName: 'Vue.js', category: 'Frameworks & Libraries', aliases: ['vue', 'vuejs'] },
  { canonicalName: 'Pandas', category: 'Frameworks & Libraries', aliases: [] },
  { canonicalName: 'NumPy', category: 'Frameworks & Libraries', aliases: [] },
  { canonicalName: 'Scikit-learn', category: 'Frameworks & Libraries', aliases: ['sklearn', 'scikit learn'] },
  { canonicalName: 'PyTorch', category: 'Frameworks & Libraries', aliases: ['torch'] },
  { canonicalName: 'TensorFlow', category: 'Frameworks & Libraries', aliases: ['tf', 'keras'] },
  { canonicalName: 'spaCy', category: 'Frameworks & Libraries', aliases: [] },
  { canonicalName: 'Hugging Face', category: 'Frameworks & Libraries', aliases: ['transformers', 'huggingface'] },
  { canonicalName: 'GraphQL', category: 'Frameworks & Libraries', aliases: [] },

  // Databases
  { canonicalName: 'PostgreSQL', category: 'Databases', aliases: ['postgres', 'psql'] },
  { canonicalName: 'MySQL', category: 'Databases', aliases: [] },
  { canonicalName: 'MongoDB', category: 'Databases', aliases: ['mongo'] },
  { canonicalName: 'Redis', category: 'Databases', aliases: [] },
  { canonicalName: 'SQLite', category: 'Databases', aliases: [] },
  { canonicalName: 'Snowflake', category: 'Databases', aliases: [] },
  { canonicalName: 'Elasticsearch', category: 'Databases', aliases: ['elastic'] },

  // Cloud Platforms
  { canonicalName: 'AWS', category: 'Cloud Platforms', aliases: ['amazon web services', 'ec2', 's3', 'lambda'] },
  { canonicalName: 'Google Cloud', category: 'Cloud Platforms', aliases: ['gcp', 'google cloud platform'] },
  { canonicalName: 'Azure', category: 'Cloud Platforms', aliases: ['microsoft azure'] },

  // Developer Tools
  { canonicalName: 'Docker', category: 'Developer Tools', aliases: ['containers'] },
  { canonicalName: 'Kubernetes', category: 'Developer Tools', aliases: ['k8s'] },
  { canonicalName: 'Git', category: 'Developer Tools', aliases: ['github', 'gitlab', 'version control'] },
  { canonicalName: 'CI/CD', category: 'Developer Tools', aliases: ['github actions', 'jenkins', 'cicd'] },
  { canonicalName: 'Terraform', category: 'Developer Tools', aliases: ['iac'] },
  { canonicalName: 'Linux', category: 'Developer Tools', aliases: ['ubuntu', 'debian'] },
  { canonicalName: 'Nginx', category: 'Developer Tools', aliases: [] },
  { canonicalName: 'Pytest', category: 'Developer Tools', aliases: [] },
  { canonicalName: 'JUnit', category: 'Developer Tools', aliases: ['mockito', 'junit5'] },
  { canonicalName: 'Maven', category: 'Developer Tools', aliases: ['apache maven', 'gradle'] },
  { canonicalName: 'Playwright', category: 'Developer Tools', aliases: ['selenium', 'cypress'] },
  { canonicalName: 'Figma', category: 'Developer Tools', aliases: ['figjam'] },
  { canonicalName: 'Tableau', category: 'Developer Tools', aliases: [] },
  { canonicalName: 'Power BI', category: 'Developer Tools', aliases: ['powerbi'] },
  { canonicalName: 'Jira', category: 'Developer Tools', aliases: [] },

  // Analytical Skills
  { canonicalName: 'Data Analysis', category: 'Analytical Skills', aliases: ['data analytics', 'exploratory data analysis', 'eda'] },
  { canonicalName: 'Machine Learning', category: 'Analytical Skills', aliases: ['ml', 'predictive modeling'] },
  { canonicalName: 'Deep Learning', category: 'Analytical Skills', aliases: ['neural networks'] },
  { canonicalName: 'Natural Language Processing', category: 'Analytical Skills', aliases: ['nlp', 'text mining'] },
  { canonicalName: 'Statistical Analysis', category: 'Analytical Skills', aliases: ['statistics', 'a/b testing', 'hypothesis testing'] },
  { canonicalName: 'System Design', category: 'Analytical Skills', aliases: ['distributed systems', 'software architecture'] },
  { canonicalName: 'Data Visualization', category: 'Analytical Skills', aliases: ['dashboards', 'reporting'] },
  { canonicalName: 'Requirements Gathering', category: 'Analytical Skills', aliases: ['business analysis', 'stakeholder analysis'] },
  { canonicalName: 'Threat Modeling', category: 'Analytical Skills', aliases: ['vulnerability assessment', 'risk analysis'] },
  { canonicalName: 'User Research', category: 'Analytical Skills', aliases: ['usability testing', 'wireframing'] },

  // Communication & Leadership
  { canonicalName: 'Technical Writing', category: 'Communication Skills', aliases: ['documentation', 'api documentation'] },
  { canonicalName: 'Stakeholder Communication', category: 'Communication Skills', aliases: ['presentation', 'cross-functional communication'] },
  { canonicalName: 'Agile Collaboration', category: 'Communication Skills', aliases: ['scrum', 'kanban'] },
  { canonicalName: 'Team Leadership', category: 'Leadership Skills', aliases: ['mentoring', 'tech lead', 'project management'] },
  { canonicalName: 'Ownership', category: 'Leadership Skills', aliases: ['end-to-end delivery', 'decision making'] },

  // Domain Skills
  { canonicalName: 'REST APIs', category: 'Domain Skills', aliases: ['rest', 'restful api', 'api design'] },
  { canonicalName: 'Microservices', category: 'Domain Skills', aliases: ['service-oriented architecture'] },
  { canonicalName: 'Network Security', category: 'Domain Skills', aliases: ['firewalls', 'siem', 'soc', 'owasp'] },
  { canonicalName: 'Database Administration', category: 'Domain Skills', aliases: ['query optimization', 'backup and recovery', 'indexing'] },
  { canonicalName: 'Automated Testing', category: 'Domain Skills', aliases: ['qa automation', 'unit testing', 'integration testing'] },
  { canonicalName: 'UI/UX Design', category: 'Domain Skills', aliases: ['prototyping', 'design systems', 'accessibility'] },
  { canonicalName: 'LLM Engineering', category: 'Domain Skills', aliases: ['prompt engineering', 'rag', 'generative ai', 'langchain'] },
  { canonicalName: 'MLOps', category: 'Domain Skills', aliases: ['model deployment', 'model monitoring'] },
  { canonicalName: 'Object-Oriented Programming', category: 'Domain Skills', aliases: ['oop', 'object oriented programming', 'solid principles'] },
  { canonicalName: 'Data Structures & Algorithms', category: 'Analytical Skills', aliases: ['data structures', 'algorithms', 'dsa'] },
];

interface RoleSeed {
  slug: string;
  title: string;
  category: string;
  description: string;
  avgSalaryRange: string;
  experienceExpectations: string;
  qualifications: string[];
  growthOutlook: string;
  sampleProjects: string[];
  skills: { name: string; importance: 'required' | 'preferred'; weight: number; targetLevel: string }[];
  certifications: { title: string; provider: string; level: string; url: string; description: string }[];
}

const CAREER_ROLES_SEED: RoleSeed[] = [
  {
    slug: 'full-stack-developer',
    title: 'Full Stack Developer',
    category: 'Software Engineering',
    description: 'Designs and ships end-to-end web applications spanning responsive UIs, REST/GraphQL APIs, relational databases, and containerized deployments.',
    avgSalaryRange: '$95,000 – $145,000',
    experienceExpectations: '1–5 years building production web apps across frontend and backend layers.',
    qualifications: ["Bachelor's in CS or equivalent portfolio", 'Proven experience deploying full-stack web services'],
    growthOutlook: 'Strong demand (+15% projected growth) leading toward Staff Engineer or Tech Lead tracks.',
    sampleProjects: ['Multi-tenant SaaS Task Platform with Auth & PostgreSQL', 'Real-time Collaborative Analytics Workspace'],
    skills: [
      { name: 'HTML', importance: 'required', weight: 10, targetLevel: 'intermediate' },
      { name: 'CSS', importance: 'required', weight: 10, targetLevel: 'intermediate' },
      { name: 'JavaScript', importance: 'required', weight: 14, targetLevel: 'advanced' },
      { name: 'TypeScript', importance: 'required', weight: 14, targetLevel: 'intermediate' },
      { name: 'React', importance: 'required', weight: 14, targetLevel: 'advanced' },
      { name: 'Node.js', importance: 'required', weight: 12, targetLevel: 'intermediate' },
      { name: 'Express.js', importance: 'preferred', weight: 8, targetLevel: 'intermediate' },
      { name: 'PostgreSQL', importance: 'required', weight: 12, targetLevel: 'intermediate' },
      { name: 'REST APIs', importance: 'required', weight: 10, targetLevel: 'intermediate' },
      { name: 'Docker', importance: 'preferred', weight: 8, targetLevel: 'beginner' },
      { name: 'Git', importance: 'required', weight: 8, targetLevel: 'intermediate' },
    ],
    certifications: [
      { title: 'Meta Full-Stack Engineer Certificate', provider: 'Coursera', level: 'Intermediate', url: 'https://www.coursera.org', description: 'Covers React, Node.js, relational databases, and API architecture.' },
      { title: 'AWS Certified Developer - Associate', provider: 'Amazon Web Services', level: 'Associate', url: 'https://aws.amazon.com/certification/', description: 'Validates cloud-native application deployment and serverless integration.' },
    ],
  },
  {
    slug: 'frontend-developer',
    title: 'Frontend Developer',
    category: 'Software Engineering',
    description: 'Builds accessible, high-performance user interfaces, design systems, and state-driven client applications.',
    avgSalaryRange: '$85,000 – $135,000',
    experienceExpectations: '1–4 years crafting modern component architectures and responsive layouts.',
    qualifications: ['Strong JavaScript/TypeScript fundamentals', 'Portfolio demonstrating accessible, responsive web UIs'],
    growthOutlook: 'Steady demand with specialization paths in Design Engineering and Frontend Architecture.',
    sampleProjects: ['Accessible Component Design System Library', 'Interactive Data Visualization Dashboard'],
    skills: [
      { name: 'HTML', importance: 'required', weight: 12, targetLevel: 'advanced' },
      { name: 'CSS', importance: 'required', weight: 12, targetLevel: 'advanced' },
      { name: 'JavaScript', importance: 'required', weight: 16, targetLevel: 'advanced' },
      { name: 'TypeScript', importance: 'required', weight: 14, targetLevel: 'intermediate' },
      { name: 'React', importance: 'required', weight: 16, targetLevel: 'advanced' },
      { name: 'Tailwind CSS', importance: 'preferred', weight: 8, targetLevel: 'intermediate' },
      { name: 'Next.js', importance: 'preferred', weight: 8, targetLevel: 'intermediate' },
      { name: 'Git', importance: 'required', weight: 8, targetLevel: 'intermediate' },
      { name: 'UI/UX Design', importance: 'preferred', weight: 8, targetLevel: 'beginner' },
    ],
    certifications: [
      { title: 'Front-End Developer Professional Certificate', provider: 'freeCodeCamp', level: 'Foundational', url: 'https://www.freecodecamp.org', description: 'Hands-on curriculum covering responsive design, JS algorithms, and React.' },
    ],
  },
  {
    slug: 'backend-developer',
    title: 'Backend Developer',
    category: 'Software Engineering',
    description: 'Architects resilient APIs, authentication systems, data pipelines, and scalable microservices.',
    avgSalaryRange: '$95,000 – $150,000',
    experienceExpectations: '2–5 years designing server-side APIs, relational data models, and distributed workflows.',
    qualifications: ['Proficiency in Python, Node.js, Java, or Go', 'Deep familiarity with SQL databases and caching'],
    growthOutlook: 'High demand for distributed systems and high-throughput API engineering.',
    sampleProjects: ['Rate-Limited Event Ingestion & Webhook Service', 'Role-Based Auth & Audit Logging API'],
    skills: [
      { name: 'Python', importance: 'required', weight: 14, targetLevel: 'advanced' },
      { name: 'Node.js', importance: 'preferred', weight: 10, targetLevel: 'intermediate' },
      { name: 'FastAPI', importance: 'preferred', weight: 10, targetLevel: 'intermediate' },
      { name: 'PostgreSQL', importance: 'required', weight: 14, targetLevel: 'advanced' },
      { name: 'SQL', importance: 'required', weight: 12, targetLevel: 'advanced' },
      { name: 'Redis', importance: 'preferred', weight: 8, targetLevel: 'intermediate' },
      { name: 'REST APIs', importance: 'required', weight: 14, targetLevel: 'advanced' },
      { name: 'Docker', importance: 'required', weight: 10, targetLevel: 'intermediate' },
      { name: 'System Design', importance: 'preferred', weight: 10, targetLevel: 'intermediate' },
    ],
    certifications: [
      { title: 'PostgreSQL Associate Certification', provider: 'EDB / PostgreSQL', level: 'Intermediate', url: 'https://www.postgresql.org/docs/', description: 'Validates indexing, query tuning, and transactional integrity.' },
    ],
  },
  {
    slug: 'data-analyst',
    title: 'Data Analyst',
    category: 'Data & Analytics',
    description: 'Transforms raw operational datasets into clear KPI dashboards, cohort reports, and actionable business insights.',
    avgSalaryRange: '$70,000 – $110,000',
    experienceExpectations: '0–3 years working with SQL queries, BI tools, and statistical reporting.',
    qualifications: ['Fluency in SQL and spreadsheet/BI modeling', 'Clear storytelling with data'],
    growthOutlook: 'Consistent growth across product, finance, and operations teams; bridges to Analytics Engineer or Data Scientist.',
    sampleProjects: ['Customer Churn & Cohort Retention Dashboard', 'E-Commerce Funnel Conversion Analysis'],
    skills: [
      { name: 'SQL', importance: 'required', weight: 18, targetLevel: 'advanced' },
      { name: 'Python', importance: 'required', weight: 12, targetLevel: 'intermediate' },
      { name: 'Pandas', importance: 'required', weight: 10, targetLevel: 'intermediate' },
      { name: 'Data Analysis', importance: 'required', weight: 14, targetLevel: 'advanced' },
      { name: 'Data Visualization', importance: 'required', weight: 12, targetLevel: 'intermediate' },
      { name: 'Tableau', importance: 'preferred', weight: 10, targetLevel: 'intermediate' },
      { name: 'Power BI', importance: 'preferred', weight: 8, targetLevel: 'intermediate' },
      { name: 'Statistical Analysis', importance: 'required', weight: 10, targetLevel: 'intermediate' },
      { name: 'Stakeholder Communication', importance: 'required', weight: 8, targetLevel: 'intermediate' },
    ],
    certifications: [
      { title: 'Google Data Analytics Professional Certificate', provider: 'Coursera', level: 'Foundational', url: 'https://www.coursera.org', description: 'Covers SQL, data cleaning, visualization, and analytical workflows.' },
    ],
  },
  {
    slug: 'data-scientist',
    title: 'Data Scientist',
    category: 'Data & Analytics',
    description: 'Builds statistical models, causal experiments, and machine learning predictors to inform product and strategic decisions.',
    avgSalaryRange: '$110,000 – $165,000',
    experienceExpectations: '2–5 years applying statistical inference, feature engineering, and supervised ML.',
    qualifications: ["Bachelor's/Master's in quantitative discipline or proven ML portfolio", 'Strong Python, SQL, and experiment design'],
    growthOutlook: 'High-impact role transitioning toward Principal Data Scientist or ML Engineering.',
    sampleProjects: ['Demand Forecasting Pipeline with Feature Store', 'Bayesian A/B Testing Framework'],
    skills: [
      { name: 'Python', importance: 'required', weight: 16, targetLevel: 'advanced' },
      { name: 'SQL', importance: 'required', weight: 14, targetLevel: 'intermediate' },
      { name: 'Pandas', importance: 'required', weight: 12, targetLevel: 'advanced' },
      { name: 'NumPy', importance: 'required', weight: 10, targetLevel: 'intermediate' },
      { name: 'Scikit-learn', importance: 'required', weight: 14, targetLevel: 'advanced' },
      { name: 'Statistical Analysis', importance: 'required', weight: 14, targetLevel: 'advanced' },
      { name: 'Machine Learning', importance: 'required', weight: 14, targetLevel: 'advanced' },
      { name: 'Data Visualization', importance: 'preferred', weight: 8, targetLevel: 'intermediate' },
    ],
    certifications: [
      { title: 'IBM Data Science Professional Certificate', provider: 'Coursera', level: 'Intermediate', url: 'https://www.coursera.org', description: 'End-to-end Python, SQL, data visualization, and machine learning labs.' },
    ],
  },
  {
    slug: 'machine-learning-engineer',
    title: 'Machine Learning Engineer',
    category: 'AI & Machine Learning',
    description: 'Productionizes ML models, builds scalable training/inference pipelines, and optimizes model latency and drift monitoring.',
    avgSalaryRange: '$125,000 – $185,000',
    experienceExpectations: '2–5 years shipping ML services into production with CI/CD and containerization.',
    qualifications: ['Strong software engineering + ML fundamentals', 'Experience with PyTorch/Scikit-learn and Docker'],
    growthOutlook: 'Rapidly expanding (+23% projected) as enterprises operationalize predictive and generative systems.',
    sampleProjects: ['Containerized Real-Time Recommendation Engine', 'Automated Model Evaluation & Drift Pipeline'],
    skills: [
      { name: 'Python', importance: 'required', weight: 16, targetLevel: 'advanced' },
      { name: 'Machine Learning', importance: 'required', weight: 16, targetLevel: 'advanced' },
      { name: 'PyTorch', importance: 'required', weight: 12, targetLevel: 'intermediate' },
      { name: 'Scikit-learn', importance: 'required', weight: 12, targetLevel: 'advanced' },
      { name: 'Docker', importance: 'required', weight: 10, targetLevel: 'intermediate' },
      { name: 'MLOps', importance: 'required', weight: 12, targetLevel: 'intermediate' },
      { name: 'FastAPI', importance: 'preferred', weight: 8, targetLevel: 'intermediate' },
      { name: 'AWS', importance: 'preferred', weight: 8, targetLevel: 'intermediate' },
      { name: 'SQL', importance: 'required', weight: 8, targetLevel: 'intermediate' },
    ],
    certifications: [
      { title: 'AWS Certified Machine Learning - Specialty', provider: 'Amazon Web Services', level: 'Specialty', url: 'https://aws.amazon.com/certification/', description: 'Validates data engineering, modeling, and MLOps deployment on AWS.' },
    ],
  },
  {
    slug: 'ai-engineer',
    title: 'AI Engineer',
    category: 'AI & Machine Learning',
    description: 'Builds intelligent applications leveraging NLP, semantic search, embeddings, retrieval-augmented generation, and LLM APIs.',
    avgSalaryRange: '$130,000 – $195,000',
    experienceExpectations: '1–4 years integrating foundation models, vector retrieval, and evaluation harnesses.',
    qualifications: ['Strong Python/TypeScript API engineering', 'Hands-on NLP, embeddings, and prompt evaluation experience'],
    growthOutlook: 'One of the fastest-growing roles in modern software engineering.',
    sampleProjects: ['Semantic Document Search & Evaluation Suite', 'Multi-Step Structured Extraction Service'],
    skills: [
      { name: 'Python', importance: 'required', weight: 14, targetLevel: 'advanced' },
      { name: 'LLM Engineering', importance: 'required', weight: 16, targetLevel: 'intermediate' },
      { name: 'Natural Language Processing', importance: 'required', weight: 14, targetLevel: 'intermediate' },
      { name: 'Hugging Face', importance: 'preferred', weight: 10, targetLevel: 'intermediate' },
      { name: 'FastAPI', importance: 'required', weight: 10, targetLevel: 'intermediate' },
      { name: 'TypeScript', importance: 'preferred', weight: 8, targetLevel: 'intermediate' },
      { name: 'PostgreSQL', importance: 'preferred', weight: 8, targetLevel: 'intermediate' },
      { name: 'Docker', importance: 'preferred', weight: 8, targetLevel: 'beginner' },
      { name: 'REST APIs', importance: 'required', weight: 10, targetLevel: 'intermediate' },
    ],
    certifications: [
      { title: 'DeepLearning.AI Generative AI Specialization', provider: 'DeepLearning.AI', level: 'Intermediate', url: 'https://www.deeplearning.ai', description: 'Covers transformer architectures, fine-tuning, RLHF, and RAG systems.' },
    ],
  },
  {
    slug: 'cloud-engineer',
    title: 'Cloud Engineer',
    category: 'Cloud & Infrastructure',
    description: 'Designs secure, cost-efficient cloud infrastructure using infrastructure-as-code, networking, and managed cloud services.',
    avgSalaryRange: '$105,000 – $160,000',
    experienceExpectations: '2–5 years administering AWS, GCP, or Azure environments with Terraform.',
    qualifications: ['Hands-on cloud networking & IAM security', 'Infrastructure-as-Code proficiency'],
    growthOutlook: 'High demand across enterprise modernization and multi-cloud reliability.',
    sampleProjects: ['Multi-Region VPC & ECS Deployment with Terraform', 'Automated Cloud Cost & IAM Compliance Auditor'],
    skills: [
      { name: 'AWS', importance: 'required', weight: 16, targetLevel: 'advanced' },
      { name: 'Google Cloud', importance: 'preferred', weight: 10, targetLevel: 'intermediate' },
      { name: 'Terraform', importance: 'required', weight: 14, targetLevel: 'intermediate' },
      { name: 'Docker', importance: 'required', weight: 12, targetLevel: 'intermediate' },
      { name: 'Linux', importance: 'required', weight: 12, targetLevel: 'advanced' },
      { name: 'Bash', importance: 'required', weight: 10, targetLevel: 'intermediate' },
      { name: 'Network Security', importance: 'preferred', weight: 10, targetLevel: 'intermediate' },
      { name: 'Kubernetes', importance: 'preferred', weight: 10, targetLevel: 'beginner' },
    ],
    certifications: [
      { title: 'AWS Certified Solutions Architect - Associate', provider: 'Amazon Web Services', level: 'Associate', url: 'https://aws.amazon.com/certification/', description: 'Core architectural certification for resilient, secure AWS workloads.' },
    ],
  },
  {
    slug: 'devops-engineer',
    title: 'DevOps Engineer',
    category: 'Cloud & Infrastructure',
    description: 'Automates build pipelines, container orchestration, observability, and zero-downtime deployment workflows.',
    avgSalaryRange: '$110,000 – $165,000',
    experienceExpectations: '2–5 years managing CI/CD, Kubernetes clusters, and production reliability.',
    qualifications: ['Strong Linux, Docker, and CI/CD pipeline ownership', 'Automation scripting in Python or Bash'],
    growthOutlook: 'Steady demand evolving toward Platform Engineering and SRE.',
    sampleProjects: ['Zero-Downtime Blue/Green Deployment Pipeline', 'Kubernetes Observability Stack with Automated Alerts'],
    skills: [
      { name: 'Docker', importance: 'required', weight: 16, targetLevel: 'advanced' },
      { name: 'Kubernetes', importance: 'required', weight: 14, targetLevel: 'intermediate' },
      { name: 'CI/CD', importance: 'required', weight: 16, targetLevel: 'advanced' },
      { name: 'Linux', importance: 'required', weight: 12, targetLevel: 'advanced' },
      { name: 'Terraform', importance: 'required', weight: 10, targetLevel: 'intermediate' },
      { name: 'AWS', importance: 'required', weight: 10, targetLevel: 'intermediate' },
      { name: 'Nginx', importance: 'preferred', weight: 8, targetLevel: 'intermediate' },
      { name: 'Bash', importance: 'required', weight: 8, targetLevel: 'intermediate' },
      { name: 'Git', importance: 'required', weight: 8, targetLevel: 'advanced' },
    ],
    certifications: [
      { title: 'Certified Kubernetes Administrator (CKA)', provider: 'CNCF', level: 'Professional', url: 'https://www.cncf.io/certification/cka/', description: 'Performance-based exam for Kubernetes cluster deployment and troubleshooting.' },
    ],
  },
  {
    slug: 'cybersecurity-analyst',
    title: 'Cybersecurity Analyst',
    category: 'Security',
    description: 'Monitors infrastructure threats, conducts vulnerability assessments, hardens application security, and leads incident response.',
    avgSalaryRange: '$90,000 – $145,000',
    experienceExpectations: '1–4 years in SOC operations, AppSec reviews, or network defense.',
    qualifications: ['Understanding of OWASP Top 10, IAM, and network protocols', 'Analytical incident triage skills'],
    growthOutlook: 'Very strong growth (+32% projected) across regulated industries and cloud-native teams.',
    sampleProjects: ['Automated OWASP Dependency & Header Scanner', 'SIEM Log Correlation & Threat Alert Playbook'],
    skills: [
      { name: 'Network Security', importance: 'required', weight: 18, targetLevel: 'advanced' },
      { name: 'Threat Modeling', importance: 'required', weight: 16, targetLevel: 'intermediate' },
      { name: 'Linux', importance: 'required', weight: 14, targetLevel: 'intermediate' },
      { name: 'Python', importance: 'required', weight: 12, targetLevel: 'intermediate' },
      { name: 'Bash', importance: 'preferred', weight: 8, targetLevel: 'intermediate' },
      { name: 'AWS', importance: 'preferred', weight: 10, targetLevel: 'beginner' },
      { name: 'Technical Writing', importance: 'required', weight: 8, targetLevel: 'intermediate' },
    ],
    certifications: [
      { title: 'CompTIA Security+', provider: 'CompTIA', level: 'Foundational', url: 'https://www.comptia.org', description: 'Industry baseline certification covering core cybersecurity operations and risk.' },
    ],
  },
  {
    slug: 'software-engineer',
    title: 'Software Engineer',
    category: 'Software Engineering',
    description: 'Solves complex product and systems challenges through clean, tested, maintainable software architecture.',
    avgSalaryRange: '$100,000 – $160,000',
    experienceExpectations: '0–5 years across data structures, algorithms, testing, and collaborative engineering.',
    qualifications: ["Bachelor's in CS or demonstrated engineering portfolio", 'Strong proficiency in at least one systems or web language'],
    growthOutlook: 'Broad foundational track with mobility across backend, platform, and product teams.',
    sampleProjects: ['Distributed Job Queue & Worker Runtime', 'Full-Stack Workflow Engine with Automated Test Suite'],
    skills: [
      { name: 'Python', importance: 'preferred', weight: 12, targetLevel: 'intermediate' },
      { name: 'TypeScript', importance: 'preferred', weight: 12, targetLevel: 'intermediate' },
      { name: 'Java', importance: 'preferred', weight: 10, targetLevel: 'intermediate' },
      { name: 'SQL', importance: 'required', weight: 12, targetLevel: 'intermediate' },
      { name: 'Git', importance: 'required', weight: 12, targetLevel: 'advanced' },
      { name: 'REST APIs', importance: 'required', weight: 12, targetLevel: 'intermediate' },
      { name: 'System Design', importance: 'required', weight: 12, targetLevel: 'intermediate' },
      { name: 'Automated Testing', importance: 'required', weight: 10, targetLevel: 'intermediate' },
      { name: 'Docker', importance: 'preferred', weight: 8, targetLevel: 'beginner' },
    ],
    certifications: [
      { title: 'CS50 Software Engineering Track', provider: 'HarvardX / edX', level: 'Foundational', url: 'https://www.edx.org', description: 'Rigorous computer science fundamentals across C, Python, SQL, and web systems.' },
    ],
  },
  {
    slug: 'business-analyst',
    title: 'Business Analyst',
    category: 'Product & Strategy',
    description: 'Bridges business stakeholders and engineering teams by translating operational requirements into clear specifications and metrics.',
    avgSalaryRange: '$75,000 – $115,000',
    experienceExpectations: '1–4 years leading requirements discovery, process mapping, and KPI reporting.',
    qualifications: ['Strong analytical writing and SQL basics', 'Experience with Agile ceremonies and stakeholder alignment'],
    growthOutlook: 'Strong bridge into Product Management or Operations Strategy.',
    sampleProjects: ['Enterprise Onboarding Bottleneck Audit & Spec', 'Executive Revenue & Funnel Metrics Workbook'],
    skills: [
      { name: 'Requirements Gathering', importance: 'required', weight: 18, targetLevel: 'advanced' },
      { name: 'Stakeholder Communication', importance: 'required', weight: 16, targetLevel: 'advanced' },
      { name: 'SQL', importance: 'required', weight: 12, targetLevel: 'intermediate' },
      { name: 'Data Analysis', importance: 'required', weight: 12, targetLevel: 'intermediate' },
      { name: 'Data Visualization', importance: 'preferred', weight: 10, targetLevel: 'intermediate' },
      { name: 'Agile Collaboration', importance: 'required', weight: 12, targetLevel: 'intermediate' },
      { name: 'Jira', importance: 'preferred', weight: 8, targetLevel: 'intermediate' },
      { name: 'Technical Writing', importance: 'required', weight: 10, targetLevel: 'intermediate' },
    ],
    certifications: [
      { title: 'PMI Professional in Business Analysis (PMI-PBA)', provider: 'PMI', level: 'Professional', url: 'https://www.pmi.org', description: 'Covers requirements elicitation, traceability, and solution evaluation.' },
    ],
  },
  {
    slug: 'ui-ux-designer',
    title: 'UI/UX Designer',
    category: 'Design & Product',
    description: 'Crafts intuitive user journeys, wireframes, accessible design systems, and validated interactive prototypes.',
    avgSalaryRange: '$80,000 – $130,000',
    experienceExpectations: '1–4 years shipping digital product interfaces backed by usability research.',
    qualifications: ['Design portfolio showing end-to-end UX case studies', 'Fluency in Figma and accessibility standards'],
    growthOutlook: 'Steady demand in SaaS and AI-native product teams.',
    sampleProjects: ['Multi-Role SaaS Design System & Token Library', 'Usability Study & Onboarding Redesign'],
    skills: [
      { name: 'UI/UX Design', importance: 'required', weight: 18, targetLevel: 'advanced' },
      { name: 'Figma', importance: 'required', weight: 18, targetLevel: 'advanced' },
      { name: 'User Research', importance: 'required', weight: 14, targetLevel: 'intermediate' },
      { name: 'HTML', importance: 'preferred', weight: 10, targetLevel: 'beginner' },
      { name: 'CSS', importance: 'preferred', weight: 10, targetLevel: 'beginner' },
      { name: 'Stakeholder Communication', importance: 'required', weight: 10, targetLevel: 'intermediate' },
      { name: 'Agile Collaboration', importance: 'preferred', weight: 8, targetLevel: 'intermediate' },
    ],
    certifications: [
      { title: 'Google UX Design Professional Certificate', provider: 'Coursera', level: 'Foundational', url: 'https://www.coursera.org', description: 'Covers user research, wireframing, prototyping in Figma, and usability testing.' },
    ],
  },
  {
    slug: 'database-administrator',
    title: 'Database Administrator',
    category: 'Data & Infrastructure',
    description: 'Maintains high-availability relational and analytical databases, query performance, backup automation, and schema governance.',
    avgSalaryRange: '$90,000 – $140,000',
    experienceExpectations: '2–5 years managing production PostgreSQL, MySQL, or cloud database clusters.',
    qualifications: ['Deep SQL tuning and indexing expertise', 'Backup/recovery and security hardening experience'],
    growthOutlook: 'Stable enterprise demand with growing overlap in Cloud Data Engineering.',
    sampleProjects: ['Zero-Downtime Schema Migration & Partitioning Plan', 'Automated Point-in-Time Recovery Drill'],
    skills: [
      { name: 'SQL', importance: 'required', weight: 18, targetLevel: 'advanced' },
      { name: 'PostgreSQL', importance: 'required', weight: 16, targetLevel: 'advanced' },
      { name: 'Database Administration', importance: 'required', weight: 16, targetLevel: 'advanced' },
      { name: 'MySQL', importance: 'preferred', weight: 10, targetLevel: 'intermediate' },
      { name: 'Linux', importance: 'required', weight: 10, targetLevel: 'intermediate' },
      { name: 'Bash', importance: 'preferred', weight: 8, targetLevel: 'intermediate' },
      { name: 'AWS', importance: 'preferred', weight: 8, targetLevel: 'beginner' },
    ],
    certifications: [
      { title: 'PostgreSQL Professional Certification', provider: 'PostgreSQL / EDB', level: 'Professional', url: 'https://www.postgresql.org/docs/', description: 'Validates replication, performance tuning, and disaster recovery.' },
    ],
  },
  {
    slug: 'qa-engineer',
    title: 'QA Engineer',
    category: 'Quality & Testing',
    description: 'Builds automated end-to-end, API, and regression test suites to safeguard release velocity and software reliability.',
    avgSalaryRange: '$75,000 – $120,000',
    experienceExpectations: '1–4 years writing Playwright/Pytest automated suites integrated into CI/CD.',
    qualifications: ['Strong test strategy and bug triage discipline', 'Programming skills in TypeScript or Python'],
    growthOutlook: 'Growing focus on SDET (Software Development Engineer in Test) and CI test automation.',
    sampleProjects: ['Cross-Browser Playwright E2E Suite in GitHub Actions', 'Contract & Load Testing Harness for REST APIs'],
    skills: [
      { name: 'Automated Testing', importance: 'required', weight: 18, targetLevel: 'advanced' },
      { name: 'Playwright', importance: 'required', weight: 14, targetLevel: 'intermediate' },
      { name: 'Pytest', importance: 'preferred', weight: 10, targetLevel: 'intermediate' },
      { name: 'JavaScript', importance: 'required', weight: 10, targetLevel: 'intermediate' },
      { name: 'Python', importance: 'preferred', weight: 10, targetLevel: 'intermediate' },
      { name: 'CI/CD', importance: 'required', weight: 10, targetLevel: 'intermediate' },
      { name: 'SQL', importance: 'preferred', weight: 8, targetLevel: 'beginner' },
      { name: 'Git', importance: 'required', weight: 8, targetLevel: 'intermediate' },
    ],
    certifications: [
      { title: 'ISTQB Certified Tester Foundation Level', provider: 'ISTQB', level: 'Foundational', url: 'https://www.istqb.org', description: 'Standardized software testing terminology, test design, and lifecycle practices.' },
    ],
  },
  {
    slug: 'software-developer',
    title: 'Software Developer',
    category: 'Software Engineering',
    description: 'Designs, implements, tests, and maintains desktop, web, and backend applications across core programming languages and relational databases.',
    avgSalaryRange: '$88,000 – $140,000',
    experienceExpectations: '0–4 years delivering tested application features, debugging issues, and collaborating in Git workflows.',
    qualifications: ["Bachelor's in Computer Science or practical application portfolio", 'Solid foundations in OOP, SQL, and version control'],
    growthOutlook: 'High baseline demand (+17% projected) spanning SaaS, enterprise IT, and product engineering.',
    sampleProjects: ['Cross-Platform Task & Time Tracker with SQL Persistence', 'RESTful Inventory & Order Processing Service with Unit Tests'],
    skills: [
      { name: 'Object-Oriented Programming', importance: 'required', weight: 14, targetLevel: 'intermediate' },
      { name: 'Data Structures & Algorithms', importance: 'required', weight: 12, targetLevel: 'intermediate' },
      { name: 'SQL', importance: 'required', weight: 12, targetLevel: 'intermediate' },
      { name: 'Git', importance: 'required', weight: 12, targetLevel: 'intermediate' },
      { name: 'REST APIs', importance: 'required', weight: 12, targetLevel: 'intermediate' },
      { name: 'Automated Testing', importance: 'required', weight: 10, targetLevel: 'intermediate' },
      { name: 'Python', importance: 'preferred', weight: 10, targetLevel: 'intermediate' },
      { name: 'Java', importance: 'preferred', weight: 10, targetLevel: 'intermediate' },
      { name: 'JavaScript', importance: 'preferred', weight: 10, targetLevel: 'intermediate' },
      { name: 'Agile Collaboration', importance: 'preferred', weight: 8, targetLevel: 'intermediate' },
    ],
    certifications: [
      { title: 'CS50 Introduction to Computer Science', provider: 'HarvardX / edX', level: 'Foundational', url: 'https://www.edx.org', description: 'Covers algorithms, data structures, SQL, and software engineering fundamentals.' },
    ],
  },
  {
    slug: 'java-developer',
    title: 'Java Developer',
    category: 'Software Engineering',
    description: 'Builds enterprise-grade backend services, microservices, and transactional APIs using Java, Spring Boot, Hibernate/JPA, and relational databases.',
    avgSalaryRange: '$95,000 – $150,000',
    experienceExpectations: '1–5 years shipping JVM services with Spring Boot, Maven/Gradle, JUnit, and SQL.',
    qualifications: ['Strong Java and Object-Oriented Programming expertise', 'Production or project experience with Spring Boot and REST APIs'],
    growthOutlook: 'Sustained enterprise demand across fintech, healthcare, e-commerce, and cloud backend platforms.',
    sampleProjects: ['Spring Boot Microservice with JWT Auth & PostgreSQL', 'Event-Driven Order Fulfillment API with JUnit & Docker'],
    skills: [
      { name: 'Java', importance: 'required', weight: 20, targetLevel: 'advanced' },
      { name: 'Spring Boot', importance: 'required', weight: 18, targetLevel: 'intermediate' },
      { name: 'Object-Oriented Programming', importance: 'required', weight: 12, targetLevel: 'advanced' },
      { name: 'Hibernate', importance: 'preferred', weight: 10, targetLevel: 'intermediate' },
      { name: 'SQL', importance: 'required', weight: 12, targetLevel: 'intermediate' },
      { name: 'PostgreSQL', importance: 'preferred', weight: 8, targetLevel: 'intermediate' },
      { name: 'REST APIs', importance: 'required', weight: 12, targetLevel: 'intermediate' },
      { name: 'Maven', importance: 'required', weight: 10, targetLevel: 'intermediate' },
      { name: 'JUnit', importance: 'required', weight: 10, targetLevel: 'intermediate' },
      { name: 'Microservices', importance: 'preferred', weight: 8, targetLevel: 'beginner' },
      { name: 'Git', importance: 'required', weight: 8, targetLevel: 'intermediate' },
      { name: 'Docker', importance: 'preferred', weight: 8, targetLevel: 'beginner' },
    ],
    certifications: [
      { title: 'Oracle Certified Professional: Java SE Developer', provider: 'Oracle', level: 'Professional', url: 'https://education.oracle.com/', description: 'Validates core Java syntax, concurrency, streams, and JVM fundamentals.' },
      { title: 'VMware Spring Certified Professional', provider: 'Broadcom / Spring', level: 'Professional', url: 'https://spring.io/academy', description: 'Covers Spring Boot auto-configuration, Spring Data JPA, security, and testing.' },
    ],
  },
  {
    slug: 'python-developer',
    title: 'Python Developer',
    category: 'Software Engineering',
    description: 'Develops scalable web backends, automation tools, and data processing pipelines with Python, FastAPI/Django, PostgreSQL, and Pytest.',
    avgSalaryRange: '$92,000 – $148,000',
    experienceExpectations: '1–5 years building Python APIs, asynchronous workers, and clean tested modules.',
    qualifications: ['Strong Python fluency and clean modular design', 'Experience with FastAPI, Django, or Flask and SQL databases'],
    growthOutlook: 'Fast-growing versatility bridging backend engineering, automation, and AI/data platforms.',
    sampleProjects: ['Async FastAPI Document Processing & Webhook Service', 'Django Multi-Tenant Analytics Portal with Pytest Suite'],
    skills: [
      { name: 'Python', importance: 'required', weight: 20, targetLevel: 'advanced' },
      { name: 'FastAPI', importance: 'required', weight: 14, targetLevel: 'intermediate' },
      { name: 'Django', importance: 'preferred', weight: 12, targetLevel: 'intermediate' },
      { name: 'Flask', importance: 'preferred', weight: 8, targetLevel: 'intermediate' },
      { name: 'SQL', importance: 'required', weight: 12, targetLevel: 'intermediate' },
      { name: 'PostgreSQL', importance: 'required', weight: 12, targetLevel: 'intermediate' },
      { name: 'REST APIs', importance: 'required', weight: 12, targetLevel: 'intermediate' },
      { name: 'Pytest', importance: 'required', weight: 10, targetLevel: 'intermediate' },
      { name: 'Docker', importance: 'preferred', weight: 8, targetLevel: 'intermediate' },
      { name: 'Git', importance: 'required', weight: 8, targetLevel: 'intermediate' },
      { name: 'Redis', importance: 'preferred', weight: 6, targetLevel: 'beginner' },
    ],
    certifications: [
      { title: 'PCAP – Certified Associate in Python Programming', provider: 'Python Institute', level: 'Associate', url: 'https://pythoninstitute.org/pcap', description: 'Demonstrates fluency in Python OOP, modules, exceptions, and standard libraries.' },
    ],
  },
];

const SAMPLE_JOBS_SEED = [
  {
    title: 'Full Stack Software Engineer (React & Node)',
    company: 'Northstar Ledger Systems (Sample)',
    category: 'Software Engineering',
    location: 'San Francisco, CA',
    work_mode: 'hybrid',
    employment_type: 'full-time',
    experience_level: 'mid',
    salary_range: '$120,000 – $150,000',
    required_skills: ['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'Docker', 'REST APIs'],
    description: 'Build customer-facing financial workflow dashboards and reliable TypeScript APIs backed by PostgreSQL and containerized CI/CD pipelines.',
  },
  {
    title: 'Junior Frontend Engineer',
    company: 'Fieldnote Studio (Sample)',
    category: 'Software Engineering',
    location: 'Remote (US)',
    work_mode: 'remote',
    employment_type: 'full-time',
    experience_level: 'entry',
    salary_range: '$85,000 – $105,000',
    required_skills: ['HTML', 'CSS', 'JavaScript', 'React', 'TypeScript', 'Tailwind CSS', 'Git'],
    description: 'Collaborate with product designers to implement accessible UI components, responsive layouts, and interactive client-side state.',
  },
  {
    title: 'Applied AI / NLP Engineer',
    company: 'Veridian Document Labs (Sample)',
    category: 'AI & Machine Learning',
    location: 'New York, NY',
    work_mode: 'hybrid',
    employment_type: 'full-time',
    experience_level: 'mid',
    salary_range: '$140,000 – $175,000',
    required_skills: ['Python', 'FastAPI', 'Natural Language Processing', 'LLM Engineering', 'PostgreSQL', 'Docker'],
    description: 'Develop semantic document parsing, structured entity extraction, and explainable scoring pipelines with strict evaluation benchmarks.',
  },
  {
    title: 'Data Analyst — Product Growth',
    company: 'Beacon Commerce (Sample)',
    category: 'Data & Analytics',
    location: 'Austin, TX',
    work_mode: 'remote',
    employment_type: 'full-time',
    experience_level: 'entry',
    salary_range: '$78,000 – $98,000',
    required_skills: ['SQL', 'Python', 'Pandas', 'Data Analysis', 'Tableau', 'Statistical Analysis'],
    description: 'Analyze user activation funnels, design A/B test evaluations, and deliver clear executive dashboards.',
  },
  {
    title: 'DevOps & Cloud Infrastructure Engineer',
    company: 'HarborGrid Cloud (Sample)',
    category: 'Cloud & Infrastructure',
    location: 'Seattle, WA',
    work_mode: 'onsite',
    employment_type: 'full-time',
    experience_level: 'senior',
    salary_range: '$145,000 – $180,000',
    required_skills: ['AWS', 'Docker', 'Kubernetes', 'Terraform', 'CI/CD', 'Linux', 'Bash'],
    description: 'Own multi-region Kubernetes infrastructure, Terraform modules, automated security scanning, and zero-downtime release pipelines.',
  },
  {
    title: 'Backend Python & FastAPI Engineer',
    company: 'Kinetic Health Data (Sample)',
    category: 'Software Engineering',
    location: 'Boston, MA',
    work_mode: 'hybrid',
    employment_type: 'full-time',
    experience_level: 'mid',
    salary_range: '$118,000 – $148,000',
    required_skills: ['Python', 'FastAPI', 'PostgreSQL', 'Redis', 'Docker', 'REST APIs', 'Pytest'],
    description: 'Architect HIPAA-conscious REST APIs, asynchronous processing queues, and optimized PostgreSQL data schemas.',
  },
  {
    title: 'Java Spring Boot Developer',
    company: 'Summit Core Banking (Sample)',
    category: 'Software Engineering',
    location: 'Charlotte, NC',
    work_mode: 'hybrid',
    employment_type: 'full-time',
    experience_level: 'mid',
    salary_range: '$110,000 – $142,000',
    required_skills: ['Java', 'Spring Boot', 'Hibernate', 'PostgreSQL', 'REST APIs', 'Maven', 'JUnit', 'Docker'],
    description: 'Develop resilient payment ledger microservices in Java and Spring Boot with comprehensive JUnit coverage and PostgreSQL persistence.',
  },
  {
    title: 'Software Developer Intern',
    company: 'CanvasWorks Engineering (Sample)',
    category: 'Software Engineering',
    location: 'Remote (North America)',
    work_mode: 'remote',
    employment_type: 'internship',
    experience_level: 'entry',
    salary_range: '$35 – $45 / hr',
    required_skills: ['Python', 'JavaScript', 'Git', 'SQL', 'Object-Oriented Programming', 'Automated Testing'],
    description: 'Join a product engineering squad for a 12-week mentorship track shipping full-stack features, API endpoints, and automated tests.',
  },
  {
    title: 'Python Automation & Data Contractor',
    company: 'Bridgewater Analytics Group (Sample)',
    category: 'Data & Analytics',
    location: 'Remote',
    work_mode: 'remote',
    employment_type: 'contract',
    experience_level: 'mid',
    salary_range: '$65 – $85 / hr',
    required_skills: ['Python', 'Pandas', 'SQL', 'FastAPI', 'Pytest', 'Git'],
    description: 'Contract engagement building scheduled ETL ingestion workers, data validation checks, and reporting APIs.',
  },
  {
    title: 'QA Automation Engineer (Playwright)',
    company: 'ClearPath Logistics (Sample)',
    category: 'Quality & Testing',
    location: 'Chicago, IL',
    work_mode: 'remote',
    employment_type: 'part-time',
    experience_level: 'mid',
    salary_range: '$50 – $65 / hr',
    required_skills: ['Automated Testing', 'Playwright', 'TypeScript', 'CI/CD', 'Git', 'REST APIs'],
    description: 'Build and maintain end-to-end browser test suites, API contract checks, and release quality gates.',
  },
  {
    title: 'Cybersecurity Operations Analyst',
    company: 'Sentinel Ridge Bank (Sample)',
    category: 'Security',
    location: 'Reston, VA',
    work_mode: 'onsite',
    employment_type: 'full-time',
    experience_level: 'mid',
    salary_range: '$105,000 – $135,000',
    required_skills: ['Network Security', 'Threat Modeling', 'Linux', 'Python', 'Technical Writing'],
    description: 'Monitor SIEM alerts, conduct application threat modeling reviews, and coordinate vulnerability remediation across engineering.',
  },
];

export function seedInitialData(): void {
  const db = getDb();

  // Idempotently ensure all taxonomy skills exist
  const upsertTax = db.prepare(
    `INSERT INTO skill_taxonomy (canonical_name, category, aliases_json)
     VALUES (?, ?, ?)
     ON CONFLICT(canonical_name) DO UPDATE SET category = excluded.category, aliases_json = excluded.aliases_json`
  );
  for (const s of SKILL_TAXONOMY_SEED) {
    upsertTax.run(s.canonicalName, s.category, JSON.stringify(s.aliases));
  }

  // Idempotently insert any missing career roles, required skills, and certifications
  const findRole = db.prepare('SELECT id FROM career_roles WHERE slug = ?');
  const insertRole = db.prepare(`
    INSERT INTO career_roles (slug, title, category, description, avg_salary_range, experience_expectations, qualifications_json, growth_outlook, sample_projects_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertRoleSkill = db.prepare(`
    INSERT INTO role_required_skills (role_id, skill_name, normalized_name, importance, weight, target_level)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const insertCert = db.prepare(`
    INSERT INTO certifications (role_id, title, provider, level, url, description)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  for (const r of CAREER_ROLES_SEED) {
    const existing = findRole.get(r.slug) as { id: number } | undefined;
    if (!existing) {
      const result = insertRole.run(
        r.slug,
        r.title,
        r.category,
        r.description,
        r.avgSalaryRange,
        r.experienceExpectations,
        JSON.stringify(r.qualifications),
        r.growthOutlook,
        JSON.stringify(r.sampleProjects)
      );
      const roleId = Number(result.lastInsertRowid);
      for (const sk of r.skills) {
        insertRoleSkill.run(roleId, sk.name, sk.name.toLowerCase(), sk.importance, sk.weight, sk.targetLevel);
      }
      for (const cert of r.certifications) {
        insertCert.run(roleId, cert.title, cert.provider, cert.level, cert.url, cert.description);
      }
    }
  }

  // Idempotently insert sample job listings and backfill employment_type on any earlier seed rows
  const findJob = db.prepare('SELECT id FROM job_listings WHERE title = ? AND company = ?');
  const updateJobEmployment = db.prepare('UPDATE job_listings SET employment_type = ? WHERE id = ?');
  const insertJob = db.prepare(`
    INSERT INTO job_listings (title, company, category, location, work_mode, employment_type, experience_level, salary_range, required_skills_json, description, is_sample_data)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);
  for (const j of SAMPLE_JOBS_SEED) {
    const existing = findJob.get(j.title, j.company) as { id: number } | undefined;
    if (!existing) {
      insertJob.run(
        j.title,
        j.company,
        j.category,
        j.location,
        j.work_mode,
        j.employment_type,
        j.experience_level,
        j.salary_range,
        JSON.stringify(j.required_skills),
        j.description
      );
    } else {
      updateJobEmployment.run(j.employment_type, existing.id);
    }
  }
}

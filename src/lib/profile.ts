import homeData from '../data/home.json';
import careerData from '../data/career.json';

export const HOW_I_WORK = homeData.how_i_work;
export const STATS = homeData.stats;
export const ETHOS = homeData.ethos;

export const SKILLS = careerData.skills;
export const CERTS: ReadonlyArray<{ name: string; by: string; when: string; url?: string }> = careerData.certs;
export const AWARDS = careerData.awards;
export const EDUCATION = careerData.education;
export const LEADERSHIP = careerData.leadership;

export const GITHUB_PROJECTS = [
  {
    name: 'Copy Salesforce Code',
    repo: 'Copy-Salesforce-Code',
    tag: 'Chrome extension · JavaScript',
    blurb: 'Adds a one-click Copy button to code inside Salesforce Setup. A small productivity tool for Salesforce developers, published on the Chrome Web Store.',
    year: '2019',
    href2: { label: 'Chrome Web Store', href: 'https://chromewebstore.google.com/detail/copy-salesforce-code/nmbfpjnjhckcffgpcdahlebepedkoaib' },
    c: 'butter',
  },
  {
    name: 'Aura Picklist',
    repo: 'aura-picklist',
    tag: 'Salesforce · Aura component',
    blurb: 'One Lightning Aura component that works as a single-select or multi-select picklist, with a scratch-org build and CodeQL checks.',
    year: '2020',
    c: 'sky',
  },
  {
    name: 'LWC Lookup',
    repo: 'lwc-lookup',
    tag: 'Salesforce · Lightning Web Components',
    blurb: 'A reusable lookup field built with Lightning Web Components, for building Salesforce screens faster.',
    year: '2020',
    c: 'blush',
  },
  {
    name: 'The Morse Code',
    repo: 'the-morse-code',
    tag: 'Python · Flask',
    blurb: 'An encryptor and decryptor for Morse code, built on Flask. Archived now, kept for the build and test setup.',
    year: '2020',
    c: 'lilac',
  },
  {
    name: 'Deep Learning, Basic to Advanced',
    repo: 'DL-Basic-To-Advanced',
    tag: 'Notebooks · Deep learning',
    blurb: 'My notes and code from a deep learning series, as Jupyter notebooks you can run on Binder.',
    year: '2022',
    c: 'peach',
  },
] as const;

export const GITHUB_USER = 'hemendrarajawat';

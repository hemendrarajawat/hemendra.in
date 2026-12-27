import { config, collection, singleton, fields } from '@keystatic/core';

const tagOptions = [
  { label: 'Agentforce', value: 'agentforce' },
  { label: 'Agentforce Voice', value: 'agentforce voice' },
  { label: 'Apex', value: 'apex' },
  { label: 'Binary Classification', value: 'binary classification' },
  { label: 'Bulkification', value: 'bulkification' },
  { label: 'Career', value: 'career' },
  { label: 'Classification', value: 'classification' },
  { label: 'Deep Learning', value: 'deep learning' },
  { label: 'ElevenLabs', value: 'elevenlabs' },
  { label: 'Engineering Management', value: 'engineering management' },
  { label: 'Generative AI', value: 'generative ai' },
  { label: 'Governor Limits', value: 'governor limits' },
  { label: 'Leadership', value: 'leadership' },
  { label: 'Machine Learning', value: 'machine learning' },
  { label: 'Mentoring', value: 'mentoring' },
  { label: 'Pre-trained Model', value: 'pre-trained model' },
  { label: 'Product', value: 'product' },
  { label: 'Pygame', value: 'pygame' },
  { label: 'Python', value: 'python' },
  { label: 'Reinforcement Learning', value: 'reinforcement learning' },
  { label: 'Salesforce', value: 'salesforce' },
  { label: 'Scikit-learn', value: 'scikit-learn' },
  { label: 'Service Cloud', value: 'service cloud' },
  { label: 'TensorFlow', value: 'tensorflow' },
  { label: 'Testing', value: 'testing' },
  { label: 'Vibe Coding', value: 'vibe coding' },
  { label: 'Voice', value: 'voice' },
  { label: 'Web App', value: 'web app' },
] as const;

const categoryOptions = [
  { label: 'GenAI', value: 'GenAI' },
  { label: 'Leadership', value: 'Leadership' },
  { label: 'Machine Learning', value: 'Machine Learning' },
  { label: 'Projects', value: 'Projects' },
  { label: 'Salesforce', value: 'Salesforce' },
] as const;

const accentOptions = [
  { label: 'None', value: '' },
  { label: 'Butter', value: 'butter' },
  { label: 'Peach', value: 'peach' },
  { label: 'Sage', value: 'sage' },
  { label: 'Sky', value: 'sky' },
  { label: 'Lilac', value: 'lilac' },
  { label: 'Blush', value: 'blush' },
] as const;

const sharedArticleSchema = {
  description: fields.text({ label: 'Description', multiline: true }),
  slug: fields.text({ label: 'Slug override', description: 'Overrides the URL slug (leave blank to use the title slug)' }),
  date: fields.date({ label: 'Published Date' }),
  lastmod: fields.date({ label: 'Last Modified' }),
  draft: fields.checkbox({ label: 'Draft', defaultValue: false }),
  tags: fields.array(fields.text({ label: 'Tag' }), {
    label: 'Tags',
    description: `Existing tags: ${tagOptions.map((t) => t.value).join(', ')}`,
    itemLabel: (p) => p.value,
  }),
  categories: fields.multiselect({
    label: 'Categories',
    options: categoryOptions,
    description: 'Add a new option to categoryOptions in keystatic.config.ts to introduce a new category.',
  }),
};

const blogSchema = {
  ...sharedArticleSchema,
  cover: fields.image({ label: 'Cover image', directory: 'public/blog', publicPath: '/blog/' }),
};

const projectSchema = {
  ...sharedArticleSchema,
  cover: fields.image({ label: 'Cover image', directory: 'public/projects', publicPath: '/projects/' }),
  accent: fields.select({
    label: 'Accent colour',
    options: accentOptions,
    defaultValue: '',
  }),
  stack: fields.array(fields.text({ label: 'Technology' }), {
    label: 'Stack',
    itemLabel: (p) => p.value,
  }),
  links: fields.array(
    fields.object({
      label: fields.text({ label: 'Label' }),
      href: fields.text({ label: 'URL' }),
    }),
    { label: 'Links', itemLabel: (p) => p.fields.label.value || 'Link' }
  ),
  status: fields.text({ label: 'Status', description: 'e.g. Live, In progress' }),
  kind: fields.text({ label: 'Kind', description: 'e.g. Web app · Side project' }),
};

const textDecoder = new TextDecoder();
const textEncoder = new TextEncoder();

/**
 * Protects LaTeX math (which contains `{}` that MDX treats as JS expressions)
 * and restores currency `$` escapes so Keystatic edits standard `.md` files
 * without turning tables into Markdoc tags or breaking math/currency.
 */
function escapeMdForKeystatic(md: string): string {
  const parts = md.split(/(^```[\s\S]*?^```\s*$)/gm);
  return parts
    .map((part, idx) => {
      if (idx % 2 === 1) return part;
      const withMathFences = part.replace(
        /^\$\$\r?\n([\s\S]*?)\r?\n\$\$$/gm,
        (_m, body: string) => '```math\n' + body + '\n```'
      );
      return withMathFences
        .split(/(`[^`\n]+`)/g)
        .map((seg, i) => {
          if (i % 2 === 1) return seg;
          return seg.replace(
            /(?<!\\)\$(?!\d[\d,.]*(?:\s|$|[.,;:!?)\]]))(?!\$)([^\n$`]+?)(?<!\\)\$/g,
            (m, inner: string) => (/[{}<>]/.test(inner) ? '`math:' + inner + '`' : m)
          );
        })
        .join('');
    })
    .join('');
}

function unescapeMdFromKeystatic(md: string): string {
  const withDisplayMath = md.replace(
    /^```math\r?\n([\s\S]*?)\r?\n```$/gm,
    (_m, body: string) => '$$\n' + body + '\n$$'
  );
  const withInlineMath = withDisplayMath.replace(
    /`math:([^`\n]+)`/g,
    (_m, inner: string) => '$' + inner + '$'
  );
  return withInlineMath
    .split(/(```[\s\S]*?```|\$\$[\s\S]*?\$\$|`[^`\n]+`)/g)
    .map((part, idx) => {
      if (idx % 2 === 1) return part;
      return part.replace(/(?<!\\)\$(\d[\d,]*(?:\.\d+)?)(?![\d$])/g, '\\$$$1');
    })
    .join('');
}

function markdownField(opts: {
  label: string;
  description?: string;
  image?: { directory: string; publicPath: string } | false;
}) {
  const base = fields.mdx({
    label: opts.label,
    description: opts.description,
    extension: 'md',
    options: {
      image: opts.image ?? false,
    },
  });
  return {
    ...base,
    parse(value: Parameters<typeof base.parse>[0], extra: Parameters<typeof base.parse>[1]) {
      const content = extra.content
        ? textEncoder.encode(escapeMdForKeystatic(textDecoder.decode(extra.content)))
        : extra.content;
      return base.parse(value, { ...extra, content });
    },
    serialize(value: Parameters<typeof base.serialize>[0], extra: Parameters<typeof base.serialize>[1]) {
      const out = base.serialize(value, extra);
      if (!out.content) return out;
      return {
        ...out,
        content: textEncoder.encode(unescapeMdFromKeystatic(textDecoder.decode(out.content))),
      };
    },
  };
}

export default config({
  storage: { kind: 'local' },

  singletons: {
    site: singleton({
      label: 'Site settings',
      path: 'src/data/site',
      format: { data: 'json' },
      schema: {
        url: fields.text({ label: 'Site URL', description: 'e.g. https://hemendra.in' }),
        name: fields.text({ label: 'Your name' }),
        description: fields.text({ label: 'Default SEO description', multiline: true }),
        email: fields.text({ label: 'Contact email' }),
        gaId: fields.text({ label: 'Google Analytics ID', description: 'e.g. G-XXXXXXXXXX — leave blank to disable' }),
        resume: fields.text({ label: 'Resume file path', description: 'e.g. /home/hemendra_resume.pdf' }),
        repo: fields.text({ label: 'Source code URL' }),
        social: fields.object({
          linkedin: fields.text({ label: 'LinkedIn URL' }),
          github: fields.text({ label: 'GitHub URL' }),
          kaggle: fields.text({ label: 'Kaggle URL' }),
          youtube: fields.text({ label: 'YouTube URL' }),
          x: fields.text({ label: 'X (Twitter) URL' }),
          instagram: fields.text({ label: 'Instagram URL' }),
        }, { label: 'Social profiles — leave blank to hide' }),
        nav: fields.array(
          fields.object({
            href: fields.text({ label: 'URL', description: 'e.g. /about/' }),
            label: fields.text({ label: 'Label' }),
          }),
          { label: 'Header navigation', itemLabel: (p) => p.fields.label.value || 'Link' }
        ),
        footer_cta: fields.text({ label: 'Footer call-to-action text', multiline: true }),
      },
    }),

    home: singleton({
      label: 'Home page',
      path: 'src/data/home',
      format: { data: 'json' },
      schema: {
        lede: fields.text({ label: 'Hero lede (HTML allowed for <mark> highlights)', multiline: true }),
        ethos: fields.text({ label: 'Cycling ethos quote' }),
        stats: fields.array(
          fields.object({
            n: fields.text({ label: 'Number / value', description: 'e.g. 9+, ~40k' }),
            label: fields.text({ label: 'Label' }),
            c: fields.select({ label: 'Colour', options: accentOptions.slice(1), defaultValue: 'butter' }),
          }),
          { label: 'Stats', itemLabel: (p) => `${p.fields.n.value} — ${p.fields.label.value}` }
        ),
        how_i_work: fields.array(
          fields.object({
            n: fields.text({ label: 'Number', description: 'e.g. 01' }),
            title: fields.text({ label: 'Title' }),
            text: fields.text({ label: 'Body text', multiline: true }),
            c: fields.select({ label: 'Colour', options: accentOptions.slice(1), defaultValue: 'sky' }),
          }),
          { label: 'How I work', itemLabel: (p) => p.fields.title.value || 'Item' }
        ),
      },
    }),

    about: singleton({
      label: 'About page',
      path: 'src/data/about',
      format: { data: 'json' },
      schema: {
        subtitle: fields.text({ label: 'Page subtitle' }),
        story: fields.array(
          fields.text({ label: 'Paragraph (HTML allowed)', multiline: true }),
          { label: 'Story paragraphs', itemLabel: (p) => p.value.replace(/<[^>]+>/g, '').slice(0, 60) || 'Paragraph' }
        ),
        principles: fields.array(
          fields.object({
            t: fields.text({ label: 'Title' }),
            d: fields.text({ label: 'Description', multiline: true }),
          }),
          { label: 'How I work (principles)', itemLabel: (p) => p.fields.t.value || 'Principle' }
        ),
        after: fields.array(
          fields.object({
            t: fields.text({ label: 'Title' }),
            c: fields.select({ label: 'Colour', options: accentOptions.slice(1), defaultValue: 'sky' }),
            d: fields.text({ label: 'Description', multiline: true }),
            href: fields.text({ label: 'Link URL (optional)' }),
            link: fields.text({ label: 'Link label (optional)' }),
          }),
          { label: 'After hours', itemLabel: (p) => p.fields.t.value || 'Item' }
        ),
      },
    }),

    misc: singleton({
      label: 'Other pages',
      path: 'src/data/misc',
      format: { data: 'json' },
      schema: {
        search: fields.object({
          subtitle: fields.text({ label: 'Subtitle' }),
          placeholder: fields.text({ label: 'Search input placeholder' }),
        }, { label: 'Search page' }),
        not_found: fields.object({
          heading: fields.text({ label: 'Heading' }),
          body: fields.text({ label: 'Body (HTML links allowed)', multiline: true }),
        }, { label: '404 page' }),
        tags: fields.object({
          subtitle: fields.text({ label: 'Subtitle' }),
        }, { label: 'Tags page' }),
        categories: fields.object({
          subtitle: fields.text({ label: 'Subtitle' }),
        }, { label: 'Categories page' }),
      },
    }),

    article: singleton({
      label: 'Article template',
      path: 'src/data/article',
      format: { data: 'json' },
      schema: {
        subscribe: fields.object({
          heading: fields.text({ label: 'Heading' }),
          body: fields.text({ label: 'Body paragraph', multiline: true }),
          small_print: fields.text({ label: 'Small print (HTML links allowed)', multiline: true }),
        }, { label: 'Subscribe section (end of every blog post)' }),
        end_cta: fields.object({
          blog: fields.text({ label: 'Blog post CTA', multiline: true }),
          project: fields.text({ label: 'Project page CTA', multiline: true }),
        }, { label: 'End call-to-action' }),
      },
    }),

    career: singleton({
      label: 'Career page',
      path: 'src/data/career',
      format: { data: 'json' },
      schema: {
        leadership: fields.array(
          fields.object({
            big: fields.text({ label: 'Big number / value' }),
            label: fields.text({ label: 'Label', multiline: true }),
            c: fields.select({ label: 'Colour', options: accentOptions.slice(1), defaultValue: 'sky' }),
          }),
          { label: 'Leadership stats', itemLabel: (p) => `${p.fields.big.value} — ${p.fields.label.value}` }
        ),
        skills: fields.array(
          fields.object({
            group: fields.text({ label: 'Group name' }),
            c: fields.select({ label: 'Colour', options: accentOptions.slice(1), defaultValue: 'sky' }),
            items: fields.array(fields.text({ label: 'Skill' }), {
              label: 'Skills',
              itemLabel: (p) => p.value,
            }),
          }),
          { label: 'Skill groups', itemLabel: (p) => p.fields.group.value || 'Group' }
        ),
        certs: fields.array(
          fields.object({
            name: fields.text({ label: 'Certification name' }),
            by: fields.text({ label: 'Issuer' }),
            when: fields.text({ label: 'Date / validity', description: 'e.g. Dec 2022 or Aug 2022 – Aug 2025' }),
            url: fields.text({ label: 'Credential URL (optional)', description: 'Links to the certificate or issuer page' }),
          }),
          { label: 'Certifications', itemLabel: (p) => p.fields.name.value || 'Cert' }
        ),
        awards: fields.array(
          fields.object({
            name: fields.text({ label: 'Award name' }),
            badge: fields.text({ label: 'Badge label (optional)' }),
            by: fields.text({ label: 'Awarded by' }),
            note: fields.text({ label: 'Note', multiline: true }),
            c: fields.select({ label: 'Colour', options: accentOptions.slice(1), defaultValue: 'butter' }),
          }),
          { label: 'Awards', itemLabel: (p) => p.fields.name.value || 'Award' }
        ),
        education: fields.array(
          fields.object({
            degree: fields.text({ label: 'Degree' }),
            field: fields.text({ label: 'Field of study' }),
            school: fields.text({ label: 'School / university' }),
            logo: fields.image({ label: 'Logo', directory: 'public/logos', publicPath: '/logos/' }),
            url: fields.text({ label: 'School URL' }),
            place: fields.text({ label: 'Location' }),
            when: fields.text({ label: 'Years', description: 'e.g. 2026 – Present' }),
            status: fields.text({ label: 'Status', description: 'e.g. In progress, Graduated' }),
            c: fields.select({ label: 'Colour', options: accentOptions.slice(1), defaultValue: 'sky' }),
            note: fields.text({ label: 'Note', multiline: true }),
            hidden: fields.checkbox({ label: 'Hide from page', defaultValue: false }),
          }),
          { label: 'Education', itemLabel: (p) => `${p.fields.hidden.value ? '(hidden) ' : ''}${p.fields.degree.value} — ${p.fields.school.value}` }
        ),
      },
    }),
  },

  collections: {
    blog: collection({
      label: 'Blog Posts',
      slugField: 'title',
      path: 'src/content/blog/*',
      format: { contentField: 'content' },
      schema: {
        title: fields.slug({ name: { label: 'Title' } }),
        ...blogSchema,
        content: markdownField({
          label: 'Content',
          image: { directory: 'public/blog', publicPath: '/blog/' },
        }),
      },
    }),

    projects: collection({
      label: 'Projects',
      slugField: 'title',
      path: 'src/content/projects/*',
      format: { contentField: 'content' },
      schema: {
        title: fields.slug({ name: { label: 'Title' } }),
        ...projectSchema,
        content: markdownField({
          label: 'Content',
          image: { directory: 'public/projects', publicPath: '/projects/' },
        }),
      },
    }),

    experience: collection({
      label: 'Experience',
      slugField: 'title',
      path: 'src/content/experience/*',
      format: { contentField: 'notes' },
      schema: {
        title: fields.slug({ name: { label: 'Role title' } }),
        company: fields.text({ label: 'Company' }),
        logo: fields.image({ label: 'Logo', directory: 'public/logos', publicPath: '/logos/' }),
        place: fields.text({ label: 'Location' }),
        employment: fields.text({ label: 'Employment type', description: 'e.g. Full-time' }),
        start: fields.text({ label: 'Start date', description: 'YYYY-MM' }),
        end: fields.text({ label: 'End date', description: 'YYYY-MM — leave empty if current role' }),
        summary: fields.text({ label: 'Summary', multiline: true }),
        highlights: fields.array(fields.text({ label: 'Highlight', multiline: true }), {
          label: 'Highlights',
          itemLabel: (p) => p.value.slice(0, 60) || 'Highlight',
        }),
        notes: markdownField({ label: 'Extended notes (optional)' }),
      },
    }),

    pages: collection({
      label: 'Pages',
      slugField: 'title',
      path: 'src/content/pages/*',
      format: { contentField: 'content' },
      schema: {
        title: fields.slug({ name: { label: 'Title' } }),
        description: fields.text({ label: 'Description', multiline: true }),
        date: fields.date({ label: 'Date' }),
        lastmod: fields.date({ label: 'Last Modified' }),
        content: markdownField({ label: 'Content' }),
      },
    }),
  },
});

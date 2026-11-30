import type {SidebarsConfig} from '@docusaurus/plugin-content-docs';

const sidebars: SidebarsConfig = {
  organizationSidebar: [
    {
      type: 'category',
      label: 'Overview',
      link: {
        type: 'generated-index',
        title: 'Organization',
        slug: '/organization'
      },
      items: [
        'intro',
        {
          type: 'category',
          label: 'Governance',
          link: {
            type: 'generated-index',
            title: 'Governance'
          },
          items: [
            {
              type: 'doc',
              id: 'bylaws',
              label: 'Bylaws'
            }
          ]
        },
        'team',
        'values',
        'glossary'
      ]
    }
  ],
  operationsSidebar: [
    {
      type: 'category',
      label: 'Overview',
      link: {
        type: 'generated-index',
        title: 'Operations',
        slug: '/operations'
      },
      items: [
        {
          type: 'category',
          label: 'Operations',
          link: {
            type: 'generated-index',
            title: 'Operations'
          },
          items: [
            'operations/hot-operations',
            'operations/extreme-compliance',
            'operations/branding-internally'
          ]
        },
        {
          type: 'category',
          label: 'Platform',
          link: {
            type: 'generated-index',
            title: 'Platform'
          },
          items: [
            'platform/backend-stellar',
            'platform/issuerlink-features',
            'platform/issuers-dot-info'
          ]
        },
        {
          type: 'category',
          label: 'Investors',
          link: {
            type: 'generated-index',
            title: 'Investors'
          },
          items: [
            'investors/investor-banking',
            'investors/investor-correspondence'
          ]
        }
      ]
    }
  ],
  complianceSidebar: [
    {
      type: 'category',
      label: 'Overview',
      link: {
        type: 'generated-index',
        title: 'Compliance',
        slug: '/compliance'
      },
      items: [
        'records',
        {
          type: 'category',
          label: 'Examinations',
          link: {
            type: 'doc',
            id: 'examinations/index'
          },
          items: [
            {
              type: 'category',
              label: 'Examination #1',
              link: {
                type: 'doc',
                id: 'examinations/1/index'
              },
              items: [
                'examinations/1/response-1',
                'examinations/1/response-2',
                'examinations/1/response-3',
                'examinations/1/response-4',
                'examinations/1/response-5',
                'examinations/1/response-6',
                'examinations/1/response-7',
                'examinations/1/response-8'
              ]
            }
          ]
        },
        {
          type: 'category',
          label: 'Incidents',
          link: {
            type: 'doc',
            id: 'incidents/README'
          },
          items: [
            'incidents/disposal-responsibility-map',
            'incidents/disposal',
            'incidents/customer-information',
            'incidents/containment',
            'incidents/assessment',
            'incidents/notices',
            'incidents/response',
            'incidents/vendor-oversight'
          ]
        }
      ]
    }
  ],
  financialsSidebar: [
    {
      type: 'category',
      label: 'Overview',
      link: {
        type: 'generated-index',
        title: 'Financials',
        slug: '/financials'
      },
      items: [
        {
          type: 'category',
          label: 'Taxes & Financials',
          link: {
            type: 'doc',
            id: 'finance/index'
          },
          items: [
            'finance/how-finances-work',
            'finance/operating-balances',
            'finance/annual-records',
            {
              type: 'category',
              label: 'Taxes',
              items: [
                'taxes/index',
                'taxes/cash/index',
                'taxes/cash/2025'
              ]
            }
          ]
        }
      ]
    }
  ]
};

export default sidebars;

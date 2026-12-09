import type {SidebarsConfig} from '@docusaurus/plugin-content-docs';

const sidebars: SidebarsConfig = {
  organizationSidebar: [
    'intro',
    {
      type: 'category',
      label: 'Governance',
      link: {
        type: 'generated-index',
        title: 'Governance',
        description: 'The current documentation is a working record, with numbered archives preserving earlier snapshots. Major releases publish material governance changes following ratification by a simple DUNA vote and any other required corporate approvals. A major release must have a positive major version number and both minor and patch numbers equal to zero (X.0.0). For example, 1.0.0 qualifies, but 0.4.0, 1.1.0, and 1.0.1 do not. Even if 1.1.0 is the first release in the 1.x.x series, it does not activate new bylaws; if 1.0.0 is skipped, the 0.3.0 baseline remains effective until a subsequent qualifying major release. Minor and patch releases may record operational changes and proposed amendments without changing the effective bylaws. The Bylaws page displays the latest adopted major release, starting from the 0.3.0 migration baseline; historical pages display the bylaws effective at the time of their archive. Proposed amendments lists changes under consideration. Independent administrator review is required to publish a major release, but GitHub approval does not replace governance ratification.'
      },
      items: [
        {
          type: 'doc',
          id: 'bylaws',
          label: 'Bylaws'
        },
        {
          type: 'link',
          href: '/docs/bylaws-proposed',
          label: 'Proposed amendments (current)'
        }
      ]
    },
    'team',
    'values',
    'glossary'
  ],
  operationsSidebar: [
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
  ],
  complianceSidebar: [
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
  ],
  financialsSidebar: [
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
};

export default sidebars;

interface Section {
  title: string;
  content: string;
}

export interface LimitationsSection extends Section {
  list: string[];
}

export interface ListSection extends Section {
  list: string[];
}

export type RegularSection = Section;

export interface DisclaimerSections {
  contentAggregation: RegularSection;
  noControl: RegularSection;
  limitations: LimitationsSection;
  noLiability: RegularSection;
  changes: RegularSection;
  contact: RegularSection;
}

export interface PrivacySections {
  introduction: RegularSection;
  definitions: ListSection;
  dataCollection: RegularSection;
  legalBasis: ListSection;
  dataUsage: ListSection;
  dataRetention: RegularSection;
  dataSharing: RegularSection;
  userRights: ListSection;
  dataProtection: RegularSection;
  cookies: RegularSection;
  updates: RegularSection;
  contact: RegularSection;
}

export interface TermsSections {
  introduction: RegularSection;
  definitions: ListSection;
  serviceDescription: RegularSection;
  userObligations: ListSection;
  intellectualProperty: RegularSection;
  limitations: LimitationsSection;
  termination: RegularSection;
  liability: RegularSection;
  changes: RegularSection;
  governingLaw: RegularSection;
  contact: RegularSection;
}

export interface Translations {
  privacy: {
    title: string;
    sections: PrivacySections;
  };
  disclaimer: {
    title: string;
    sections: DisclaimerSections;
  };
  terms: {
    title: string;
    sections: TermsSections;
  };
} 
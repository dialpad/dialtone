// ============================================================================
// DIALTONE QUERY CORE — Public API
// ============================================================================

// Types
export type {
  ValueObject,
  Metadata,
  ClassData,
  UtilityClassesData,
  ThemeData,
  TokenData,
  TokensData,
  ComponentProp,
  ComponentEvent,
  ComponentSlot,
  ComponentImport,
  ComponentIdentity,
  Component,
  Icon,
  IconsData,
  DocumentationFrontmatter,
  DocumentationRecord,
  DocumentationLink,
  DocumentationPageReference,
  SearchResult,
  SearchPage
} from './types.js';

export { normalizeComponents, normalizeComponentName, componentNames, componentImportStatement, componentImportNote } from './component-identity.js';
export type { InstalledComponentExports } from './component-identity.js';

// Data
export { utilityClasses, tokens, components, icons, documentation } from './data.js';

// Utility classes search
export {
  buildCompoundPropertiesSet,
  extractKeywords,
  isValueKeyword,
  valueMatchesKeyword,
  searchUtilityClasses,
  formatResults
} from './tools/utility-classes.js';

// Tokens search
export { searchTokens, formatTokenResults } from './tools/tokens.js';

// Components search
export {
  searchComponents,
  formatComponentResults,
  bundledImportRouteNote,
  sortUnifiedResults,
  formatUnifiedResults,
  formatSingleResult
} from './tools/components.js';

// Icons search
export { searchIcons, formatIconResults } from './tools/icons.js';

// Documentation search
export { searchDocumentation, formatDocumentationResults } from './tools/docs.js';

// Filters
export { applySmartFilter } from './utils/filters.js';

export { getComponentDetail, COMPONENT_SECTIONS } from './component-detail.js';
export type { ComponentDetailArgs, ComponentSection, MissingComponentReason } from './component-detail.js';

export { bundledProvenance, componentDocumentation } from './data.js';
export { paginate, createRetrievalEnvelope, formatRetrievalEnvelope, bundledDataLine, MATCH_STATES, RETRIEVAL_BUDGETS, COMPONENT_DETAIL_LIMIT } from './retrieval.js';
export type { BundledProvenance, DomainStamp, MatchState, Continuation, RetrievalEnvelope } from './retrieval.js';
export { getComponentDocumentation } from './component-documentation.js';
export type { ComponentDocCatalog, ComponentDocPage } from './component-documentation.js';
export { getDocumentationDetail, getDocumentationExampleIds } from './tools/docs.js';

export { getValueDetail, formatTokenThemes } from './value-retrieval.js';
export type { TokenThemeRecord } from './value-retrieval.js';

export { formatTokenDeprecation, formatDeprecatedValue } from './deprecation-entry.js';
export { deprecationNote } from './deprecation-note.js';
export type { DeprecationEntry, DeprecatedValueEntry } from './deprecation-entry.js';

export { parseComponentExports } from './component-exports.js';

export { getDocumentationContext } from './documentation-context.js';
export type { DocumentationContextArgs, DocumentationContextResult, DocumentationContextReference } from './documentation-context.js';

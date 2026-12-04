# The Making of joestein.dev

_Structured content, conversational interfaces, and AI-assisted software engineering._

## A portfolio you can interrogate

The premise behind [joestein.dev](https://joestein.dev) is to present experience in a way that allows visitors to explore it according to their own interests.

A visitor might inquire about a technology, describe an engineering challenge, explore a particular area of experience, or provide an entire job description.

The application draws upon structured professional experience, engineering accomplishments, independent projects, technologies, and academic history. Its primary interface is conversational, with responses combining contextual synthesis and supporting evidence drawn from across these information domains.

At some point, the portfolio became one of its own portfolio pieces.

Building this experience brought together product strategy, information architecture, AI integration, human-computer interaction, and software engineering within an AI-assisted development environment.

----------

## 01 — Product strategy & experience design

### Designing around visitor intent

The prompt-first interface allows visitors to establish their own context: a technology, a business problem, an engineering discipline, a potential collaboration, or a specific opportunity.

The interface accommodates both focused questions and substantial input, such as a project brief or job description. The resulting experience reflects what the visitor is interested in discovering.

### Receipts: experience as supporting evidence

Receipts are individually meaningful accounts of relevant experience that accompany a conversational response.

Achievements, projects, and coursework can surface together according to their relationship to the question. The summary provides synthesis; the receipts provide opportunities to explore its supporting material.

```mermaid
flowchart TD
    A["Visitor inquiry<br/>How does Joe approach software architecture?"]
    A --> B["Conversational summary"]
    B --> C["Supporting receipts"]
    C --> D["Professional achievement"]
    C --> E["Independent project"]
    C --> F["Relevant coursework"]
    B --> G["Continued conversation"]
    D --> G
    E --> G
    F --> G
```

_The composition of a response is informed by the visitor's inquiry._

### A transparent AI guide

The assistant speaks about me in the third person, establishing a clear relationship between the visitor, the assistant, and the person whose experience is being explored.

This distinction informs the conversational tone and presentation of supporting evidence.

### Helping visitors discover what they can ask

The interface applies the HCI principle of recognition over recall through prompt examples and starter questions.

Contextual follow-up suggestions are added opportunistically as the conversation develops, providing additional avenues for exploration.

A conventional Overview Mode provides direct access to the information, supporting traditional browsing and opportunities for search engine discoverability.

----------

_If information can be assembled around a visitor's intent, how should that information be represented?_

## 02 — Information architecture & structured content

The information model provides the foundation for the application. Structuring content around its meaning and relationships allows different consumers to interpret and present it according to their respective needs.

### From documents to structured knowledge

The initial professional content existed across several tailored résumé variants, each emphasizing different aspects of the same underlying experience.

Using Dropbox MCP to access the source material and Sanity MCP to populate the content platform, overlapping information was consolidated into a normalized model of canonical records and meaningful relationships.

### Content modelling in Sanity

Sanity Content Lake provides the structured content foundation.

| Information domain | Modelled content |
| --- | --- |
| Professional experience | Roles, achievements, and engineering narratives |
| Projects | Problems, solutions, technologies, and architectural decisions |
| Technologies | Canonical references and relationships |
| Education | Courses, descriptions, subject topics, and personal reflections |
| About | Biography, professional interests, and contact information |

References establish relationships between records, allowing individual concepts to retain their identity across different contexts.

```mermaid
flowchart TD
    subgraph Content["Structured content"]
        R["Roles"] --> A["Achievements"]
        E["Education"] --> C["Courses"]
        P["Projects"]
        T["Technologies"]
        B["About"]
        A --> T
        R --> T
        P --> T
    end

    Content --> G["GROQ projections"]
    G --> O["Overview"]
    G --> M["Model context"]
    G --> H["Evidence hydration"]
```

_Structured content and its relationships support multiple application consumers._

The information architecture provides a consistent vocabulary for working with experience, accomplishments, technologies, and subject matter. Content can evolve through Sanity while remaining available to each application consumer.

### Extending the information domain

Education and coursework were introduced using the established content-modelling approach.

Within the existing grounding instructions, early interactions showed Gemini connecting the new academic material to professional experience before we added course-specific narrative guidance.

### Typed access and architectural contracts

GROQ projections define how structured information is supplied to the application. Sanity TypeGen generates TypeScript definitions that connect those projections and content schemas to application code.

These contracts establish continuity between content modelling, application development, and the interfaces consuming the information.

----------

_With the information structured and accessible, how do we enable a language model to interpret and work with it?_

## 03 — AI integration & grounded generative interfaces

The conversational architecture combines the interpretive capabilities of a language model with structured information and deterministic application behaviour.

Next.js, React, TypeScript, Sanity, the Vercel AI SDK, and Google Gemini provide the runtime foundation.

### AI grounding through structured context

Published Sanity content is retrieved through GROQ and supplied directly as model context.

Direct context injection provides a retrieval-augmented generation (RAG) approach suited to the nature and scale of the information domain.

The model receives an interconnected representation of experience, including relationships between records, engineering narratives, course descriptions, and subject matter.

```mermaid
flowchart TD
    S["Sanity Content Lake"] --> G["Typed GROQ projection"]
    G --> C["Context construction"]
    Q["Visitor inquiry"] --> M["Gemini"]
    H["Conversation history"] --> M
    C --> M
    M --> P["Streamed prose"]
    M --> T["Native tool calls"]
    T --> V["Server validation"]
    G --> V
    V --> R["Hydrated evidence"]
    P --> U["Conversational interface"]
    R --> U
```

_Runtime architecture: structured context, generated interpretation, and deterministic evidence resolution._

### Dividing responsibilities between model and application

Gemini interprets visitor intent, identifies relevant information, and generates contextual narratives. The application retains responsibility for record identity, authoritative metadata, validation, and rendering.

| Model responsibilities | Application responsibilities |
| --- | --- |
| Interpret visitor intent | Construct model context |
| Identify relevant evidence | Establish eligible evidence records |
| Generate contextual narratives | Validate record identifiers |
| Assess and explain relevance | Resolve authoritative metadata |
| Compose conversational responses | Render application components |

### ID-pointer hydration and data integrity

The application constructs a catalog of selectable evidence records from the structured content.

Gemini selects relevant records by identifier and produces contextual narratives explaining their relationship to the question. The application validates those identifiers and hydrates the corresponding metadata from the server's Sanity context.

Company names, roles, dates, technologies, course information, and project links displayed alongside receipts originate from their corresponding content records.

```mermaid
flowchart TD
    subgraph Model["Model-generated selection"]
        I["Record identifier"]
        N["Tailored narrative"]
        S["Relevance score"]
        M["Match reason"]
    end

    I --> V{"Valid evidence ID?"}
    V -->|Yes| H["Resolve source record"]
    V -->|No| X["Discard selection"]

    D["Sanity context"] --> H

    H --> R["Hydrated receipt"]
    N --> R
    S --> R
    M --> R

    R --> U["Receipt component"]
```

_The identifier connects generated interpretation to authoritative source data._

The integrity of record identity and associated metadata is established through deterministic application logic.

### Generative UI and structured tool calling

The Vercel AI SDK connects Gemini's native tool-calling capabilities to application-owned React components.

Zod schemas define the contracts through which the model participates in assembling a response.

Through `showReceipts`, the application validates the model's evidence selections, hydrates them with authoritative metadata, and renders them as React components.

The model's contribution to an individual receipt is represented by a compact contract:

```typescript
type ReceiptSelection = {
  id: string;
  tailoredNarrative: string;
  relevanceScore: number;
  matchReason?: string;
};
```

_Simplified representation of the model-facing receipt selection contract._

The generated narrative and relevance assessment are combined with the resolved source record to produce the rendered receipt.

### Relevance and AI explainability

Each receipt includes a contextual narrative, with an information disclosure that, when available, reveals the model's relevance assessment and explains its connection to the visitor's inquiry.

This provides an additional layer of transparency within the evidence-discovery experience.

### Multi-turn conversational context

Previous questions and assistant prose provide conversational continuity; hydrated cards and diagnostic traces remain outside subsequent model history.

Follow-up questions can build upon concepts and information already introduced without requiring the visitor to reconstruct the original context.

----------

_How do these different forms of structured and generated information become a coherent interactive experience?_

## 04 — Frontend architecture & human-computer interaction

### Semantic-first development

The initial application was deliberately built using unstyled semantic HTML.

Content structure, navigation, conversation behaviour, evidence selection, and interaction could be experienced and evaluated in the browser before introducing visual design.

This established a functioning application whose information architecture and behaviour informed the subsequent presentation layer.

### Semantic interface contracts

Semantic HTML describes the structure of the information. Application state describes what is happening. Presentation determines how those facts are expressed visually.

Structural hooks, meaningful state attributes, and semantic design tokens establish explicit contracts between these layers.

These are semantic interface contracts: an application exposes meaningful structure and behaviour through a consistent interface that its consumers can interpret according to their respective responsibilities.

```mermaid
flowchart TD
    A["Application behaviour<br/>Domain logic and state"]
    A --> B["Semantic interface contracts<br/>HTML · structural hooks · state attributes"]
    B --> C["Presentation<br/>Layout and branding"]
    B --> D["Accessibility<br/>Assistive technology"]
    B --> E["Agent interaction<br/>Browser-based agents"]
```

_The semantic interface provides a common foundation for multiple consumers._

Consider the conversation state exposed by the application:

```tsx
<main
  data-slot="portfolio-shell"
  data-conversation-state={conversationState}
>
```

The application exposes a meaningful fact: whether a conversation has started. The presentation layer interprets that state through the corresponding structural contract.

```mermaid
flowchart LR
    subgraph I["Idle"]
        direction TB
        IH["Invitation"]
        IC["Prompt composer"]
        IE["Example prompts"]
        IH --- IC
        IC --- IE
    end

    I -->|"Question submitted"| A

    subgraph A["Active"]
        direction TB
        AQ["Visitor question"]
        AS["Streamed summary"]
        AR["Supporting receipts"]
        AC["Prompt composer"]
        AQ --- AS
        AS --- AR
        AR --- AC
    end
```

_The composer remains mounted as the presentation adapts from idle to active._

The same component retains its identity and responsibilities throughout the conversation. The surrounding experience adapts according to application state.

This is abstraction, encapsulation, and separation of concerns applied to frontend architecture.

### A functional mock as a collaborative design specification

Following extensive discussion of the visual language, interaction requirements, and intended experience, we produced a lightweight, interactive HTML/CSS mock.

The mock made the agreed concepts tangible in a browser, providing an artifact through which layout, behaviour, and design-system scope could be reviewed and approved.

It served as an actionable specification for the production presentation layer.

```mermaid
flowchart TD
    D["Discussion and agreed requirements"]
    D --> F["Semantic-first application"]
    D --> M["Interactive design mock"]

    F --> C["Established structure and behaviour"]
    M --> V["Reviewed visual and interaction specification"]

    C --> I["Presentation implementation"]
    V --> I
    I --> P["Integrated experience"]
```

_Functional implementation and visual specification converge through established contracts._

The first mock became the basis of the experience visible today, demonstrating the complementary value of detailed planning and rapid, lightweight prototyping.

### Let the receipts fall where they may

Receipts are independently readable narratives of varying lengths.

Relevance informs their arrangement, while the layout prioritizes scanning and discovery.

Each receipt occupies the space its content requires.

### Accessibility and inclusive interaction

Semantic landmarks, native controls, Base UI primitives, keyboard navigation, focus management, contrast, and reduced-motion considerations contribute to the interaction architecture.

WCAG provides established criteria for informing these decisions.

The same semantic foundation supports browser-based agents through the accessibility tree and provides a sound basis for future white-labelling.

Accessibility work contributes directly to the quality and adaptability of the underlying architecture.

### Responsive design and progressive enhancement

A persistent conversational composer introduces considerations beyond conventional width-based responsiveness.

Viewport height, available reading space, touch-target dimensions, and the presence of supplementary controls all influence the experience.

Container queries allow the composer and its companion widgets to adapt independently. Height-sensitive layout rules preserve reading space, with supplementary controls available opportunistically where space permits.

```mermaid
flowchart TD
    A["Available viewport space"]
    A --> W["Ample width and height"]
    A --> N["Narrow viewport"]
    A --> H["Limited viewport height"]

    W --> W1["Composer"]
    W --> W2["Companion prompts"]
    N --> N1["Composer"]
    N --> N2["Compact prompt picker"]
    H --> H1["Essential controls"]
    H --> H2["Preserved reading space"]
```

_The available space determines how supplementary interaction capabilities are presented._

### Adaptive conversational interaction

Conversation state and request activity are represented independently, allowing the composer, progress feedback, and supporting information to respond appropriately.

As streamed content arrives, the application gently follows its growth until the current question reaches the top of the usable viewport. Reader interaction immediately relinquishes programmatic control of the reading position.

Architectural purity made a small concession to the reading experience.

### Visual language and design system

The presentation draws upon editorial and print conventions: comfortable line lengths, typography, archival paper tones, and subtle technical metadata.

Semantic CSS design tokens, structural `data-slot` selectors, and headless interaction primitives provide the presentation foundation.

The visual hierarchy serves the structure and purpose of the information.

----------

_With the information, model, and interface operating together, how do we manage and understand the behaviour of the complete system?_

## 05 — Runtime operations, observability & reliability

Operating a conversational application involves balancing context quality, generation capacity, latency, resource consumption, and the usefulness of the resulting experience.

### Observability in an AI application

The application exposes a processing trail connecting the submitted question, supplied context, model output, application decisions, and delivered response.

Individual interactions can be inspected as complete application events.

```mermaid
flowchart TD
    A["Submitted question"] --> B["Effective model context"]
    B --> C["Provider output"]
    C --> D["Parsed tool arguments"]
    D --> E["Validation and application decisions"]
    E --> F["Delivered response"]

    A -.-> T["Turn diagnostics"]
    B -.-> T
    C -.-> T
    D -.-> T
    E -.-> T
    F -.-> T

    T --> R["Inspect or copy turn"]
```

_Observability across the execution of a conversational turn._

Visible diagnostics provide a way to investigate how information, generation, and application logic interact. Actual conversational responses become material for evaluating and refining the system.

### Model selection and quota management

The Gemini integration uses a configurable primary model and an ordered fallback chain.

Pre-output quota and rate-limit failures advance generation to the next available candidate in the chain. SDK retries are disabled, and model switching stops once response text or tool output begins.

All attempts operate within a shared execution deadline.

The default model configuration:

```text
gemini-3.5-flash-lite
    → gemini-3.1-flash-lite
    → gemini-3.8-flash
    → gemini-3.6-flash
```

### Token allocation and configurable generation

The breadth of supporting evidence influences the amount of material the model may generate.

A setting maintained in Sanity establishes the maximum number of receipts available within a conversational turn. The application derives its tool constraints, output-token allowance, hydration limit, and rendering policy from that setting.

| Maximum receipts | Output-token allowance per generation step |
| --- | --- |
| 1 | 3,000 |
| 6 | 4,500 |
| 12 | 7,500 |

The setting supports a configurable range of one to twelve receipts, with six as the default ceiling.

```mermaid
flowchart TD
    S["Sanity Site Settings<br/>Maximum receipts: 6"]
    S --> P["Server-side generation policy"]

    P --> T["Tool schema<br/>Up to 6 selections"]
    P --> B["Generation budget<br/>4,500 output tokens"]
    P --> H["Server hydration<br/>Up to 6 records"]
    P --> R["Renderer<br/>Turn-specific policy"]
```

_One configuration value governs multiple responsibilities throughout execution._

The policy is established for each conversational turn and accompanies its response. Subsequent changes to the setting affect new responses while preserving the policy associated with earlier ones.

### Content freshness and caching strategy

For each conversational request, the application retrieves fresh published content from Sanity. Newly published information can participate immediately in subsequent interactions.

Content retrieval, navigation, and conversational generation have distinct freshness and execution requirements.

| Operation | Strategy |
| --- | --- |
| Content retrieval | Fresh, non-CDN Sanity query per conversational request |
| Initial navigation | Published starter questions maintained in Sanity |
| Conversational responses | Generated on demand against the current context |
| Contextual suggestions | Generated opportunistically within the response |

Separating these responsibilities allows the application to prioritize content freshness and direct editorial control.

### Bounded generation and graceful degradation

Each question and its resulting response constitute a conversational turn. Gemini can generate the summary and supporting material in a single generation step.

If the initial generation finishes normally without a summary, the application permits one additional prose-only step within the remaining execution deadline. Both steps contribute to the same conversational response.

Receipts and contextual suggestions contribute independently when available.

A shared 50-second model-execution deadline and a single completion allowance bound the time and resources spent producing the response. Useful output is preserved while recovery remains proportionate to the visitor's request.

----------

_How were these architectural, product, and operational disciplines coordinated throughout development?_

## 06 — AI-assisted engineering & delivery

### Discovery, architectural exploration, and specification

Features were developed through conversational exploration of problems, requirements, relationships, and alternative approaches.

These discussions established architectural direction and shaped independently deliverable implementation scopes.

Agreed concepts were translated into actionable specifications with defined boundaries and acceptance criteria.

### Establishing an agent-friendly codebase

Persistent architectural guidance in `AGENTS.md` establishes conventions, responsibilities, and engineering values that carry across tasks and sessions.

Semantic structure, accessibility, presentation contracts, workspace boundaries, and content integration conventions provide a shared operating environment.

Task-specific instructions can concentrate on the intended change, while the repository maintains continuity around the principles governing its implementation.

### Collaborative content engineering through MCP

Content development became a collaborative activity across independent AI-assisted environments.

Academic material originally explored in earlier conversations was recovered, expanded, and refined in ChatGPT. The agreed information model was implemented through Codex, including Sanity schema changes and regenerated application types.

ChatGPT then used Sanity MCP to translate the collaboratively developed material into structured draft documents. Following editorial review, the approved content was published together.

```mermaid
flowchart TD
    A["ChatGPT<br/>Conversational authoring"]
    A --> B["Agreed information model"]

    B --> C["Codex<br/>Schema implementation"]
    C --> D["Sanity schemas and generated types"]

    A --> E["Agreed source content"]
    D --> F["ChatGPT + Sanity MCP"]
    E --> F

    F --> G["Structured draft documents"]
    G --> H["Human editorial review"]
    H --> I["Publication in Sanity"]
    I --> J["Application consumption"]
```

_Independent working environments collaborate through a shared content model and MCP-accessible platform._

Content schemas, generated types, Markdown specifications, functional prototypes, and architectural diagrams communicate decisions across tools and collaborators.

### Architectural values and trade-off escalation

Persistent instructions communicate both implementation conventions and the engineering values those conventions preserve.

Where a proposed change conflicts with an established architectural principle, the trade-off becomes an explicit decision.

The coding agent can surface the conflict, explain its implications, and present a path forward. Architectural compromises become conscious decisions within the development process.

### Human and AI responsibilities

Product direction, architectural exploration, implementation, content development, and evaluation involve different forms of collaboration.

Human judgement informs requirements, priorities, trade-offs, and acceptance, while specialized AI capabilities contribute to exploration and execution.

The workflow retains familiar engineering responsibilities across security, quality, usability, cost, and maintainability.

----------

## That's the making of joestein.dev.

What I particularly enjoyed about this project was discovering how these different disciplines complemented one another, and how much room there was for experimentation within a deliberately structured approach.

The application continues to evolve, and there's plenty more to explore.

If you found a particular aspect interesting, I'd love to hear about it. Let me know if a deeper technical exploration or a step-by-step guide to building something similar would be useful.

And if you'd like to build something together, reach out at [connect@joestein.dev](mailto:connect@joestein.dev).

[Explore joestein.dev](https://joestein.dev)

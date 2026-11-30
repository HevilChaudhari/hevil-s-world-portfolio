import { NOT_APPLICABLE, type Project, type ProjectCategory } from '@/types/project';
import { EXAMPLE_PROJECT, exampleProjects } from './examples/exampleProject';

/**
 * PORTFOLIO PROJECTS
 * ------------------
 * Add a project by appending an object to PROJECTS; the listing, the detail
 * page (#/projects/<slug>) and its table of contents update automatically.
 *
 * Every field left out shows a clearly marked "to be added" placeholder on
 * the site. Fill them in with real facts;
 * never placeholder claims.
 *
 * Full example of every field (copy, then delete what you don't need):
 *
 *   {
 *     slug: 'expense-tracker-api',
 *     title: 'Expense Tracker API',
 *     category: 'api',
 *     icon: 'api',
 *     tagline: 'One or two sentences shown on the card.',
 *     period: '2024',
 *     thumbnail: { kind: 'image', src: 'assets/projects/expense-tracker-api/cover.png', alt: 'Dashboard showing monthly totals' },
 *     overview: ['Paragraph one.', 'Paragraph two.'],
 *     problem: ['What problem does it solve, and for whom?'],
 *     objectives: ['Objective one', 'Objective two'],
 *     technologies: [{ name: 'Node.js', purpose: 'REST API server' }],
 *     architecture: {
 *       diagram: { kind: 'layers', layers: [
 *         { name: 'Client', components: ['Web app'] },
 *         { name: 'API', components: ['Auth', 'Expenses'] },
 *         { name: 'Data', components: ['PostgreSQL'] },
 *       ] },
 *       // or: diagram: { kind: 'image', image: { kind: 'image', src: 'assets/projects/x/architecture.png', alt: '...' } },
 *       description: ['How the parts fit together.'],
 *     },
 *     features: [{ title: 'Budgets', description: 'What it does.' }],
 *     implementation: [{ title: 'Authentication', body: ['How it works.'], code: { language: 'ts', snippet: '...' } }],
 *     api: [{ method: 'POST', path: '/expenses', summary: 'Create an expense', auth: 'Bearer token',
 *             request: '{ "amount": 12.5 }', response: '{ "id": 1 }', statusCodes: ['201 Created'] }],
 *     // api: NOT_APPLICABLE,   ← hides the API section
 *     media: [
 *       { kind: 'image', src: 'assets/projects/x/screen.png', alt: 'What the screenshot shows', caption: 'Optional' },
 *       { kind: 'video', title: 'Demo', youtubeId: 'VIDEO_ID' },
 *     ],
 *     challenges: [{ challenge: 'What was hard', solution: 'How it was solved' }],
 *     learnings: ['What you learned'],
 *     links: { github: 'https://github.com/...', demo: NOT_APPLICABLE },
 *   }
 *
 * Images go in public/assets/projects/<slug>/. Test cases live in testCases.ts
 * and are linked to a project by its slug.
 */
export const PROJECTS: readonly Project[] = [
  // ── Unity packages & tools ──────────────────────────────────────────────
  {
    slug: 'addressables-scene-manager',
    title: 'Addressables Scene Manager',
    category: 'tool',
    icon: 'package',
    tagline: 'Open-source additive scene-transition framework for Unity Addressables, with per-route transition rules and an awaitable API.',
    overview: [
      'A modular framework for loading and switching scenes in Unity through the Addressables system. A persistent bootstrap scene owns the manager; content scenes are loaded and unloaded additively behind a loading screen, a fade or an instant cut.',
      'Scenes are referenced by generated, strongly typed keys instead of strings, so there are no hard couplings between scenes. Around 1,700 lines of C# across 12 scripts, distributed as a UPM Git package and a .unitypackage.',
    ],
    problem: [
      'Scene changes in multi-scene projects tend to couple scenes to each other through string names and direct manager references, and Addressable scene handles leak memory when they are not released carefully.',
    ],
    technologies: [
      { name: 'Unity', purpose: '2022.3 LTS or newer' },
      { name: 'C#', purpose: 'Runtime framework and editor tooling' },
      { name: 'Addressables', purpose: 'Scene loading, unloading and handle tracking' },
      { name: 'Async/Await', purpose: 'Task<SceneInstance> awaitable transitions' },
      { name: 'Unity Editor scripting', purpose: 'Custom inspector, code generator and property drawer' },
      { name: 'uGUI / TextMeshPro', purpose: 'Loading screen, fader and progress UI' },
    ],
    architecture: {
      diagram: {
        kind: 'layers',
        layers: [
          { name: 'Triggers', components: ['Code (AddressableSceneEvents)', 'SceneTransitionTrigger (UI buttons)'] },
          { name: 'Event bus & API', components: ['Static events', 'Task<SceneInstance> API'] },
          { name: 'Orchestrator', components: ['AddressableSceneManager (DontDestroyOnLoad)', 'Transition routing rules'] },
          { name: 'Transitions', components: ['Additive loading scene', 'SceneFader', 'Direct cut'] },
          { name: 'Addressables', components: ['Scene registry', 'AsyncOperationHandle tracking'] },
        ],
      },
      description: [
        'An additive bootstrap pattern: the bootstrap scene loads once and keeps the manager alive. When a scene change is requested, the current scene handle is released and the next Addressable scene is fetched and activated behind the chosen transition.',
        'Requests come in through a static event bus, so UI, gameplay or network code can change scenes without a reference to the manager.',
      ],
    },
    features: [
      { title: 'Transition routing matrix', description: 'Per-route From → To rules choose the transition style (loading scene, fade or instant cut), with <Any> wildcards as fallbacks.' },
      { title: 'Strongly typed scene keys', description: 'One click in the manager inspector generates an AddressableSceneKeys class of constants, so scene names autocomplete and typos fail at compile time.' },
      { title: '[AddressableSceneKey] dropdown', description: 'A custom property drawer turns any string field into a dropdown of the registered scenes.' },
      { title: 'Awaitable and event-driven', description: 'Fire-and-forget LoadScene calls or awaitable LoadSceneAsync, plus started / progress / loaded / failed events for UI, audio or analytics.' },
      { title: 'Loading screen with minimum hold', description: 'An additive loading scene with progress bar, percentage and spinner, held for a configurable minimum time so short loads do not flicker.' },
      { title: 'Leak-free unloading', description: 'Tracks SceneInstance and AsyncOperationHandle lifecycles so scenes and their assets are released cleanly across all three transition styles.' },
    ],
    implementation: [
      {
        title: 'Loading a scene',
        body: ['Scenes are loaded through the event bus with generated keys, either fire-and-forget or awaited. The transition style comes from the routing rules unless the call overrides it.'],
        code: {
          language: 'csharp',
          snippet: `// Fire and forget, using generated constants
AddressableSceneEvents.LoadScene(AddressableSceneKeys.MainMenu);

// Awaitable transition
var sceneInstance = await AddressableSceneEvents.LoadSceneAsync(AddressableSceneKeys.Gameplay);

// Override the transition style for this call
AddressableSceneEvents.LoadScene(AddressableSceneKeys.Level01, SceneTransitionStyle.ScreenFader);`,
          caption: 'From the package README',
        },
      },
    ],
    api: NOT_APPLICABLE,
    links: { github: 'https://github.com/HevilChaudhari/Addressables-Scene-Manager' },
  },
  {
    slug: 'addressables-content-manager',
    title: 'Addressables Content Manager',
    category: 'tool',
    icon: 'package',
    tagline: 'Drop-in Unity framework for remote Addressables content: runtime catalogs, size checks, cache-aware downloads and progress UI.',
    overview: [
      'A Unity framework for streaming content from a remote server or CDN with Addressables. It loads remote catalogs at runtime, checks how much needs downloading, skips bundles that are already cached, downloads with normalised progress, then switches to the target scene.',
      'The download logic (AddressableDownloadService) is kept separate from the UI and scene presentation (AddressablesBundleDownloader). Around 2,250 lines of C#, distributed as a UPM Git package and a .unitypackage.',
    ],
    technologies: [
      { name: 'Unity', purpose: '2021.3 or newer' },
      { name: 'C#', purpose: 'Download service and drop-in components' },
      { name: 'Addressables', purpose: 'Remote catalogs, bundle downloads, scene loading' },
      { name: 'Remote CDN', purpose: 'Content hosted outside the player build' },
      { name: 'Unity Package Manager', purpose: 'Distribution as a Git package' },
      { name: 'uGUI / TextMeshPro', purpose: 'Optional progress bar and status text bindings' },
    ],
    architecture: {
      diagram: {
        kind: 'layers',
        layers: [
          { name: 'Presentation', components: ['AddressablesBundleDownloader', 'Drop-in loader UI prefabs'] },
          { name: 'Service', components: ['AddressableDownloadService'] },
          { name: 'Addressables', components: ['Remote catalog', 'Download size check', 'Bundle cache'] },
          { name: 'Content host', components: ['Remote CDN'] },
        ],
      },
      description: [
        'The pure service handles initialisation, catalogs, size checks and downloads with callbacks. The drop-in component sits on top: it validates dependencies, downloads bundles, reports progress to optional UI and loads the target Addressable scene.',
      ],
    },
    features: [
      { title: 'Runtime remote catalogs', description: 'Loads an external catalog.json from any URL or CDN, so content can change without rebuilding the player.' },
      { title: 'Size check and cache skipping', description: 'Checks the required download size first and skips the network transfer when the bundles are already cached.' },
      { title: 'Normalised progress', description: 'Progress from 0 to 1 with aggregated bundle counts and percentages, with throttled debug logging.' },
      { title: 'One-component flow', description: 'Dependency validation, bundle download and scene transition in a single component with drop-in UI.' },
      { title: 'Null-safe UI bindings', description: 'Optional Slider, Text and TextMeshPro references; the downloader works without any UI assigned.' },
      { title: 'Handle lifecycle management', description: 'AsyncOperationHandles are released carefully to avoid leaks and dangling operations.' },
    ],
    implementation: [
      {
        title: 'Using the download service',
        body: ['The service can be used on its own, without the drop-in component: initialise, check the size, then download with progress callbacks.'],
        code: {
          language: 'csharp',
          snippet: `yield return downloadService.InitializeAsync((success, msg) => Debug.Log($"Initialized: {success}"));

yield return downloadService.GetDownloadSizeAsync("BundleA", (success, bytes, err) =>
    Debug.Log($"Required download size: {bytes} bytes"));

yield return downloadService.DownloadAsync(
    "BundleA",
    onProgress: p => Debug.Log($"Progress: {p * 100}%"),
    onComplete: (success, msg) => Debug.Log($"Complete: {msg}"));`,
          caption: 'From the package README',
        },
      },
    ],
    api: NOT_APPLICABLE,
    links: { github: 'https://github.com/HevilChaudhari/Addressables-Content-Manager' },
  },
  {
    slug: 'unity-media-compressor',
    title: 'Unity Media Compressor',
    category: 'tool',
    icon: 'package',
    tagline: 'Android package that shrinks videos and photos with hardware-accelerated MediaCodec re-encoding, without FFmpeg.',
    overview: [
      'A Unity package for Android that re-encodes videos to H.264 with the device\'s hardware encoder (MediaCodec / MediaMuxer) and downscales JPEGs on multiple threads. It reaches a 60–85% file-size reduction at near-lossless quality and adds nothing to the build size, because it uses the platform encoder instead of bundling FFmpeg. Around 1,200 lines of code.',
    ],
    technologies: [
      { name: 'Unity', purpose: 'Package and C# API' },
      { name: 'C#', purpose: 'Task-based async API' },
      { name: 'Android MediaCodec / MediaMuxer', purpose: 'Hardware-accelerated H.264 re-encoding' },
      { name: 'Android native plugin', purpose: 'Bridge between Unity and the Android media APIs' },
    ],
    features: [
      { title: 'Hardware video re-encoding', description: 'H.264 re-encoding through MediaCodec / MediaMuxer, with no FFmpeg and +0 MB build overhead.' },
      { title: 'Multithreaded JPEG downscaling', description: 'Photos are downscaled on background threads.' },
      { title: 'Correct output', description: 'Handles orientation hints and corrects presentation timestamps with nanosecond precision.' },
      { title: 'Async API', description: 'Task-based API with progress callbacks, optional gallery export and cache management.' },
    ],
    api: NOT_APPLICABLE,
  },

  // ── Games ───────────────────────────────────────────────────────────────
  {
    slug: 'ludo',
    title: 'Ludo',
    category: 'game',
    icon: 'controller',
    tagline: 'Ludo in Unity 6 with Pass & Play, AI opponents at three difficulty levels, and an event-driven architecture.',
    overview: [
      'A Ludo board game built in Unity 6 with C#. Players choose Pass & Play or a game against bots, pick the players and colours, and play with animated dice and pawn movement.',
      'The code is split into managers (board, dice, pawns, turns, bots, UI) that communicate through ScriptableObject event channels rather than direct references.',
    ],
    technologies: [
      { name: 'Unity 6', purpose: 'Engine (6000.3)' },
      { name: 'C#', purpose: 'Game logic' },
      { name: 'ScriptableObjects', purpose: 'Event channels and pooled prefab factories' },
      { name: 'Unity 2D / uGUI', purpose: 'Board, pawns and menus' },
    ],
    architecture: {
      diagram: {
        kind: 'layers',
        layers: [
          { name: 'UI presenters', components: ['Home', 'Mode selection', 'Player selection', 'In-game'] },
          { name: 'Event channels (ScriptableObjects)', components: ['Dice rolled', 'Turn changed', 'Pawn selected', 'Pawn reached home', 'Game state'] },
          { name: 'Managers', components: ['GameManager', 'TurnManager', 'DiceManager', 'PawnManager', 'BoardManager', 'BotManager'] },
          { name: 'Objects', components: ['Pawn', 'Dice', 'PrefabPool_SO factory'] },
        ],
      },
      description: [
        'Managers raise and listen to ScriptableObject event channels (dice rolled, turn changed, pawn selected, and so on), so the UI, the bots and the board logic do not depend on each other directly. Pawns are spawned through a generic ScriptableObject prefab pool.',
      ],
    },
    features: [
      { title: 'Game modes', description: 'Pass & Play on one device, or play against AI opponents.' },
      { title: 'Bot difficulty', description: 'Easy, Medium and Hard bots. The bot scores each possible pawn move by weighted priorities, such as reaching a safe zone or escaping a pawn in danger of capture.' },
      { title: 'Turn management', description: 'Turn order, extra turns and game state handled by a dedicated TurnManager.' },
      { title: 'Dice and pawn animation', description: 'Animated dice rolls and smooth pawn movement along the board waypoints.' },
      { title: 'Object pooling', description: 'A generic ScriptableObject prefab pool (PrefabPool_SO with IPoolable) for spawned objects.' },
    ],
    api: NOT_APPLICABLE,
    links: { github: 'https://github.com/HevilChaudhari/Ludo' },
  },
  {
    slug: 'uno',
    title: 'UNO',
    category: 'game',
    icon: 'cards',
    tagline: 'The UNO card game in Unity 6, with action and wild cards, the Wild Draw Four challenge, and ScriptableObject card data.',
    overview: [
      'A UNO card game built in Unity 6. It implements the core rules: matching by number, colour or action, the action cards, wild cards with a colour picker, and the Wild Draw Four bluff challenge.',
    ],
    technologies: [
      { name: 'Unity 6', purpose: 'Engine (6000.3)' },
      { name: 'C#', purpose: 'Game flow and rules' },
      { name: 'ScriptableObjects', purpose: 'Card database and game configuration' },
      { name: 'uGUI', purpose: 'Hands, piles and popups' },
    ],
    features: [
      { title: 'Core rules', description: 'Match by number, colour or action, with a fair start (the first card is never a Wild Draw Four).' },
      { title: 'Action cards', description: 'Skip, Reverse (with a turn-direction indicator) and Draw Two.' },
      { title: 'Wild cards', description: 'A colour picker popup when a Wild card is played.' },
      { title: 'Wild Draw Four challenge', description: 'The next player can challenge a Wild Draw Four as a bluff; the penalty follows the official rules.' },
      { title: 'Card data', description: 'Cards are defined in a ScriptableObject database; deck, discard pile and hands each have their own view.' },
    ],
    api: NOT_APPLICABLE,
    links: { github: 'https://github.com/HevilChaudhari/UNO' },
  },
  {
    slug: 'tri-peak-solitaire',
    title: 'Tri-Peak Solitaire',
    category: 'game',
    icon: 'cards',
    tagline: 'Classic Tri-Peak Solitaire for Android, built in Unity with card animations and ScriptableObject card data.',
    overview: [
      'A Tri-Peak Solitaire card game built in Unity 2022.3 for Android. It follows the standard rules: play cards one rank above or below the open card, draw from the stock when stuck, and clear all three peaks to win.',
    ],
    technologies: [
      { name: 'Unity 2022.3', purpose: 'Engine' },
      { name: 'C#', purpose: 'Rules and game state' },
      { name: 'ScriptableObjects', purpose: 'Card data' },
      { name: 'uGUI', purpose: 'Interface' },
    ],
    features: [
      { title: 'Tri-Peak rules', description: 'Valid moves are checked by card rank, one higher or lower than the open card.' },
      { title: 'Draw and waste piles', description: 'Draw a new open card when no move is possible.' },
      { title: 'Win and lose conditions', description: 'Plus restart and new game.' },
      { title: 'Card animations', description: 'Card flips and movement animations.' },
    ],
    api: NOT_APPLICABLE,
    links: { github: 'https://github.com/HevilChaudhari/Tri-Peak-Solitaire' },
  },
  {
    slug: 'stacky-bird-2d',
    title: 'Stacky Bird 2D',
    category: 'game',
    icon: 'controller',
    tagline: 'One-tap 2D arcade game for Android: stack blocks under the bird to clear obstacles, with a skin shop and AdMob ads.',
    overview: [
      'A casual 2D arcade game built in Unity 2022.3 for Android. Each tap spawns a block under the bird; the stack lifts it over obstacles, and collisions knock blocks off the stack.',
    ],
    technologies: [
      { name: 'Unity 2022.3', purpose: 'Engine' },
      { name: 'C#', purpose: 'Gameplay' },
      { name: '2D Physics', purpose: 'Stacking and collisions' },
      { name: 'Google Mobile Ads (AdMob)', purpose: 'Banner, interstitial and rewarded ads' },
      { name: 'PlayerPrefs', purpose: 'Coins, unlocked skins and settings' },
    ],
    features: [
      { title: 'One-tap stacking', description: 'Tap to spawn a block under the bird; stack height decides which obstacles it clears.' },
      { title: 'Enemies', description: 'Enemy birds spawn during a level and stop once the player crosses the line.' },
      { title: 'Skin shop', description: 'Colour skins bought with collected coins, saved between sessions.' },
      { title: 'Ads', description: 'AdMob banner, interstitial and rewarded ads driven by game-state changes.' },
      { title: 'Levels', description: 'Level-based progression with win and lose conditions, audio and settings.' },
    ],
    api: NOT_APPLICABLE,
    links: { github: 'https://github.com/HevilChaudhari/StackyBird2D' },
  },
  {
    slug: 'stack-race-3d',
    title: 'Stack Race 3D',
    category: 'game',
    icon: 'cube',
    tagline: '3D runner demo for Android: collect blocks, stack them under the player and spend them to cross gaps and obstacles.',
    overview: [
      'A 3D runner-style demo built in Unity 2022.3 for Android. Holding the screen moves the player forward; blocks collected along the path stack under the player and are used up to cross gaps and obstacles before the finish line.',
    ],
    technologies: [
      { name: 'Unity 2022.3', purpose: 'Engine' },
      { name: 'C#', purpose: 'Gameplay' },
      { name: 'Physics and raycasts', purpose: 'Ground, obstacle and multiplier detection' },
      { name: 'uGUI', purpose: 'Interface' },
    ],
    features: [
      { title: 'Touch movement', description: 'Touch and hold to move forward, with grid-based movement across the track.' },
      { title: 'Block stacking', description: 'Collected blocks attach under the player and are consumed to cross gaps and obstacles.' },
      { title: 'Collectables and bonus', description: 'Diamond collectables, a score multiplier and a bonus level.' },
      { title: 'Moving platforms', description: 'Platforms that move along the track.' },
      { title: 'Level flow', description: 'Game states for start, completion and restart.' },
    ],
    api: NOT_APPLICABLE,
    links: { github: 'https://github.com/HevilChaudhari/StackRace3D-Demo' },
  },
  {
    slug: 'brick-breaker',
    title: 'Brick Breaker',
    category: 'game',
    icon: 'controller',
    tagline: 'Brick Breaker in Unity 6 with touch or tilt controls, three brick types and a custom level editor that saves levels as JSON.',
    overview: [
      'A take on the classic Brick Breaker arcade game, built in Unity 6 with the new Input System. The player controls the paddle by touch or by tilting the phone, and levels are designed in a custom editor window.',
    ],
    technologies: [
      { name: 'Unity 6', purpose: 'Engine (6000.0)' },
      { name: 'C#', purpose: 'Gameplay' },
      { name: 'Input System', purpose: 'Touch and tilt controls' },
      { name: 'Unity Editor scripting', purpose: 'Level editor window' },
      { name: 'JsonUtility', purpose: 'Level files' },
    ],
    features: [
      { title: 'Touch or tilt control', description: 'Choose touch or accelerometer tilt for the paddle; the choice is saved.' },
      { title: 'Brick types', description: 'Simple, multi-hit and explosive bricks behind IBreakable / IExplodable interfaces.' },
      { title: 'Level editor', description: 'A Tools → Level Editor window saves the bricks placed in the scene as a JSON level, loaded at runtime from Resources.' },
      { title: 'Screen fitting', description: 'Walls position themselves from the viewport, so the playfield fits any screen.' },
    ],
    api: NOT_APPLICABLE,
    links: { github: 'https://github.com/HevilChaudhari/BrickBreaker' },
  },

  // ── Backend & applications ──────────────────────────────────────────────
  {
    slug: 'core-banking-system',
    title: 'Core Banking System API',
    category: 'api',
    icon: 'bank',
    tagline: 'Banking REST API in Go and PostgreSQL with an ACID ledger, deadlock-free transfers, KYC checks and JWT authentication.',
    overview: [
      'A backend REST API for core banking, written in Go on the standard library router and backed by PostgreSQL. It covers customers, accounts, deposits, withdrawals and transfers, with an immutable transaction history.',
      'It is built around the hard parts of financial software: race conditions, deadlocks during concurrent transfers between the same accounts, balance integrity and KYC validation.',
    ],
    problem: [
      'When two clients transfer money between the same two accounts in opposite directions at the same time, each can lock one account and wait for the other, and the database deadlocks. Concurrent debits can also double-spend without proper locking.',
    ],
    technologies: [
      { name: 'Go 1.22+', purpose: 'Backend service on net/http with method-based routing' },
      { name: 'PostgreSQL 16', purpose: 'ACID storage' },
      { name: 'pgx/v5 (pgxpool)', purpose: 'Driver and connection pool' },
      { name: 'golang-jwt/jwt v5', purpose: 'HS256 stateless authentication' },
      { name: 'bcrypt', purpose: 'Password hashing' },
      { name: 'nyaruka/phonenumbers', purpose: 'E.164 phone validation (libphonenumber port)' },
      { name: 'Docker / Docker Compose', purpose: 'Multi-stage container build and local stack' },
      { name: 'GitHub Actions', purpose: 'CI with the race detector' },
      { name: 'Postman', purpose: 'Collection with scripted end-to-end flows' },
    ],
    architecture: {
      diagram: {
        kind: 'layers',
        layers: [
          { name: 'Transport', components: ['net/http ServeMux', 'JWT middleware', 'Auth / Customer / Account / Transaction handlers'] },
          { name: 'Services', components: ['Auth', 'Customer', 'Account', 'Transaction engine', 'Validation module'] },
          { name: 'Repositories', components: ['Customer', 'Account', 'Transaction'] },
          { name: 'Database', components: ['PostgreSQL 16'] },
        ],
      },
      description: [
        'Clean layered architecture: HTTP handlers stay separate from business rules, which stay separate from the database. The transaction engine runs each money movement as one ACID transaction with row-level locks.',
      ],
    },
    features: [
      { title: 'Deadlock-free transfers', description: 'Account rows are always locked in the same sorted order, so opposite-direction transfers cannot wait on each other.' },
      { title: 'No double-spending', description: 'Pessimistic row-level locking (SELECT … FOR UPDATE) around every debit and credit.' },
      { title: 'Two-layer balance integrity', description: 'Service-level checks plus a database CHECK (balance >= 0) constraint.' },
      { title: 'KYC and customer state machine', description: 'Age ≥ 18, E.164 phone and RFC email validation, and customer / account status transitions.' },
      { title: 'JWT + bcrypt authentication', description: 'Stateless tokens with a 24-hour lifetime.' },
      { title: 'Ready to run', description: 'One-command Docker Compose startup and an importable Postman collection.' },
    ],
    implementation: [
      {
        title: 'Deterministic lock ordering',
        body: [
          'Both account rows are locked in one query ordered by account number. Every transfer acquires its locks in the same order regardless of direction, so a cycle of waiting transactions cannot form.',
        ],
        code: {
          language: 'sql',
          snippet: `SELECT account_number, balance, currency, status
FROM accounts
WHERE account_number IN ($1, $2)
ORDER BY account_number
FOR UPDATE;`,
        },
      },
    ],
    api: [
      { method: 'POST', path: '/auth/register', summary: 'Register a customer and receive a JWT', statusCodes: ['201 Created'] },
      { method: 'POST', path: '/auth/login', summary: 'Log in with email and password to receive a JWT' },
      { method: 'GET', path: '/customers/{id}', summary: 'Fetch a customer by id', auth: 'Bearer token' },
      { method: 'PATCH', path: '/customers/{id}', summary: 'Update customer details', auth: 'Bearer token' },
      {
        method: 'POST',
        path: '/accounts',
        summary: 'Open a bank account',
        auth: 'Bearer token',
        request: '{ "customerId": 1, "accountType": "savings", "balance": 10000, "currency": "INR" }',
        statusCodes: ['201 Created'],
      },
      { method: 'GET', path: '/customers/{id}/accounts', summary: 'List a customer\'s accounts', auth: 'Bearer token' },
      { method: 'PATCH', path: '/accounts/{accountNumber}/status', summary: 'Set account status (active, frozen, closed)', auth: 'Bearer token' },
      { method: 'POST', path: '/transactions/deposit', summary: 'Deposit funds', auth: 'Bearer token' },
      { method: 'POST', path: '/transactions/withdraw', summary: 'Withdraw funds', auth: 'Bearer token' },
      {
        method: 'POST',
        path: '/transactions/transfer',
        summary: 'Transfer between accounts (deadlock-safe)',
        auth: 'Bearer token',
        request: '{ "sourceAccountNumber": "…", "destinationAccountNumber": "…", "amount": 2500, "description": "Monthly rent split" }',
        statusCodes: ['201 Created', '400 Insufficient balance or inactive account'],
      },
      { method: 'GET', path: '/accounts/{accountNumber}/transactions', summary: 'Transaction history of an account', auth: 'Bearer token' },
    ],
    links: { github: 'https://github.com/HevilChaudhari/Banking-System' },
  },
  {
    slug: 'expense-tracker-api',
    title: 'Expense Tracker API',
    category: 'api',
    icon: 'api',
    tagline: 'REST API in Go and PostgreSQL for personal expenses: JWT auth, per-user data, filtering and a spending summary.',
    overview: [
      'A REST API for tracking expenses, written in Go on the standard library router with PostgreSQL through pgx connection pooling. Users register, log in with JWT, and manage only their own expenses.',
    ],
    technologies: [
      { name: 'Go 1.22+', purpose: 'net/http routing' },
      { name: 'PostgreSQL', purpose: 'Storage' },
      { name: 'pgx/v5', purpose: 'Driver and connection pool' },
      { name: 'golang-jwt/jwt v5', purpose: 'Authentication' },
      { name: 'bcrypt', purpose: 'Password hashing' },
      { name: 'godotenv', purpose: 'Configuration' },
    ],
    architecture: {
      diagram: {
        kind: 'layers',
        layers: [
          { name: 'Handlers', components: ['User handler', 'Expense handler', 'JWT middleware'] },
          { name: 'Services', components: ['User service', 'Expense service'] },
          { name: 'Repositories', components: ['User repository', 'Expense repository'] },
          { name: 'Database', components: ['PostgreSQL (pgxpool)'] },
        ],
      },
      description: ['Handlers → services → repositories, with the JWT middleware injecting the user into the request context so every query is scoped to that user.'],
    },
    features: [
      { title: 'Authentication', description: 'Sign-up and login with bcrypt-hashed passwords and stateless JWT.' },
      { title: 'Data isolation', description: 'Users can only view, edit or delete their own expenses.' },
      { title: 'CRUD', description: 'Create, read, update and delete expenses.' },
      { title: 'Filtering', description: 'Filter by category, minimum amount and maximum amount through query parameters.' },
      { title: 'Summary', description: 'Total count, total spent, average, highest and lowest expense.' },
    ],
    api: [
      { method: 'POST', path: '/register', summary: 'Register a user', request: '{ "name": "Jane Doe", "email": "jane@example.com", "password": "…" }', statusCodes: ['201 Created'] },
      { method: 'POST', path: '/login', summary: 'Log in and receive a JWT', statusCodes: ['200 OK'] },
      { method: 'GET', path: '/expenses', summary: 'List expenses (?category, ?minAmount, ?maxAmount)', auth: 'Bearer token' },
      { method: 'POST', path: '/expenses', summary: 'Add an expense', auth: 'Bearer token', request: '{ "title": "Groceries", "amount": 84.50, "category": "Food" }', statusCodes: ['201 Created'] },
      { method: 'GET', path: '/expenses/{id}', summary: 'Get one expense', auth: 'Bearer token' },
      { method: 'PUT', path: '/expenses/{id}', summary: 'Update an expense', auth: 'Bearer token' },
      { method: 'DELETE', path: '/expenses/{id}', summary: 'Delete an expense', auth: 'Bearer token', statusCodes: ['204 No Content'] },
      {
        method: 'GET',
        path: '/expenses/summary',
        summary: 'Spending summary',
        auth: 'Bearer token',
        response: '{ "totalExpenses": 5, "totalAmount": 342.75, "averageAmount": 68.55, "highestAmount": 150.00, "lowestAmount": 12.50 }',
      },
    ],
    links: { github: 'https://github.com/HevilChaudhari/expense-tracker-api' },
  },
  {
    slug: 'student-management-console',
    title: 'Student Management System',
    category: 'console',
    icon: 'terminal',
    tagline: 'Menu-driven C# / .NET console app for managing student records, built with a layered architecture.',
    overview: [
      'A console application in C# and .NET for adding, viewing, searching, updating and deleting student records from the terminal, with input validation that re-prompts instead of crashing.',
    ],
    technologies: [
      { name: 'C#', purpose: 'Modern features: required / init members, nullable reference types' },
      { name: '.NET', purpose: 'Console application' },
      { name: 'LINQ', purpose: 'In-memory queries' },
    ],
    architecture: {
      diagram: {
        kind: 'layers',
        layers: [
          { name: 'UI', components: ['ConsoleUI', 'MainMenuOptions enum'] },
          { name: 'Service', components: ['StudentService (validation)'] },
          { name: 'Repository', components: ['StudentRepository (in-memory)'] },
          { name: 'Model', components: ['Student'] },
        ],
      },
      description: ['A layered (N-tier) design with separation of concerns: the UI only talks to the service, which validates and calls the repository.'],
    },
    features: [
      { title: 'CRUD', description: 'Add, view, search by id, update and delete students.' },
      { title: 'Validation', description: 'Non-empty names, positive ages and grades A–F (case-insensitive), with re-prompting on bad input.' },
      { title: 'Partial updates', description: 'Fields left blank keep their value when updating.' },
      { title: 'Typed menu', description: 'Menu choices are an enum, not magic numbers.' },
    ],
    api: NOT_APPLICABLE,
    links: { github: 'https://github.com/HevilChaudhari/Student-Managerment-Console-', demo: NOT_APPLICABLE },
  },

  // ── Planned (no details yet) ────────────────────────────────────────────
  {
    slug: 'chat-application',
    title: 'Chat Application',
    category: 'realtime',
    icon: 'chat',
  },
  {
    slug: '3d-character-and-cinematics',
    title: '3D Character and Cinematic Experiments',
    category: '3d',
    icon: 'cube',
    api: NOT_APPLICABLE,
  },
];

export const CATEGORY_LABELS: Record<ProjectCategory, string> = {
  tool: 'Unity packages & tools',
  game: 'Games',
  api: 'API / backend',
  console: 'Console application',
  web: 'Web application',
  realtime: 'Real-time app',
  '3d': '3D & cinematics',
};

/** Finds a project by slug. In development, also serves the demo projects (never in production). */
export const getProject = (slug: string): Project | undefined =>
  PROJECTS.find((p) => p.slug === slug) ?? (import.meta.env.DEV ? exampleProjects().find((p) => p.slug === slug) : undefined);

/** All real projects or, on the dev server with ?example (#/projects?example), the lorem ipsum demo projects. */
export const getProjects = (example: boolean): readonly Project[] => (import.meta.env.DEV && example ? exampleProjects() : PROJECTS);

/** Dev-only slug of the fully filled example project. */
export const EXAMPLE_PROJECT_SLUG = import.meta.env.DEV ? EXAMPLE_PROJECT.slug : null;

/** Throws on duplicate or malformed slugs (runs in development). */
export function validateProjects(projects: readonly Project[]): void {
  const seen = new Set<string>();
  for (const p of projects) {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.slug)) throw new Error(`Project '${p.title}': slug '${p.slug}' must be lowercase-with-dashes.`);
    if (seen.has(p.slug)) throw new Error(`Duplicate project slug '${p.slug}'.`);
    seen.add(p.slug);
  }
}

if (import.meta.env.DEV) validateProjects(PROJECTS);

# Portfolio

Shrujan Cheruku's personal site: a marketing showcase for his career, driven by the GitHub repositories he selects and his work history.

## Language

**Desktop**:
The form the whole portfolio takes: one tiled desktop the visitor stays in from arrival to leaving. Every part of the story is a workspace or a window inside it.
_Avoid_: Page, site shell, app

**Workspace**:
One part of the portfolio's story, shown as a numbered workspace of the desktop. The set is fixed, in the order opening, timeline, projects, about, sabbatical, contact (the work before the person), and does not change when the featured projects change; all featured projects share one workspace.
_Avoid_: Section, page, screen, slide

**Step**:
One stop in the desktop's story, a single arrangement of windows within a workspace. Every workspace is one step except the projects workspace, which has one step per featured project.
_Avoid_: Stop, scroll position, workspace

**Screen**:
What a phone shows of a step at once. On a phone every step is one screen except the timeline step, which is two: the timeline, then Education & Internships over Skills. A window with more entries than fit one screen adds screens of its own (the archive, and Education's roles or Skills if they are too long for their screen). One swipe moves one screen. On a wide screen, each step is a single screen.
_Avoid_: Slide, view, workspace, page

**Page**:
The share of a window's entries that fits one screen on a phone. A window whose entries do not all fit (the archive, and Education's roles or Skills if they are too long for their screen) has several pages, each on a screen of its own. The timeline's entries collapse to their headings and never page.
_Avoid_: Screen, slide; never the desktop or a workspace

**Tiling order**:
The order a step's windows are tiled in, set by hand for each step rather than read off where they sit. Windows leave and arrive in this order when the desktop changes workspace.
_Avoid_: Reading order, z-order, DOM order

**Re-tiling**:
Windows on show in both of two steps moving and resizing straight to their new tiles, all at once, while the step changes around them. It is what neighbours do when a window opens or closes beside them.
_Avoid_: Reflow, rearranging, layout change

**Opening a window**:
A window coming on show in a step while its neighbours stay: it slides out of the edge of the desktop on the far side from the neighbours that give up their space to it, and they give it up as it comes, sharing one moving border with it.
_Avoid_: Fade in, pop in, launch; "the opening" (that is the first workspace)

**Closing a window**:
The reverse of opening a window: it slides back into the edge it came from while its neighbours fill the space it leaves.
_Avoid_: Fade out, dismiss, hide

**Disclosure**:
The window a step keeps hidden until the visitor opens it: Education & Internships on the timeline step, the archive on each step of the projects workspace. Opening it opens a window, and on a phone it shows on its own screens from the first. Moving between the step's screens keeps it open. Closing it by its opener or by Back returns to the screen it was opened from; a jump to the same step closes it too. Leaving the step closes it.
_Avoid_: Drawer, accordion, expander, toggle

**Rolling past**:
How one project gives way to the next. The tiles stay put; inside each one the old project's window slides out and the next one's slides in, like a scroll: forwards, the old goes up and the next comes from below; backwards, the reverse. A window both projects share (the stack) doesn't move. On a phone, a window turns its page the same way: its frame stays and inside it the old page's entries roll out as the next page's roll in.
_Avoid_: Crossfade, swap, carousel, page turn

**Changing workspace**:
How the desktop moves from one workspace to another. Nothing opens or closes: the old workspace's windows slide up and off one after another in tiling order, as the next workspace's come up from below in the same order (the reverse going to a lower number). A window on both workspaces (the name) travels with each one rather than staying. A jump across several workspaces travels one screen, like a step to the next. On a phone, a swipe between screens of one step whose windows all change travels the same way.
_Avoid_: Page transition, slide, scroll, swipe

**First appearance**:
How a step's windows come on show when the desktop loads, at any address. Each window slides out of the edge of the desktop its tile sits on (right, else bottom, left, top) straight into its tile, one after another in tiling order; nothing re-tiles. On a phone, where every tile spans the width, the windows come from the right and left edges by turns, the first from the right. The wheel waits until every window is in. With reduced motion the step is simply there. It plays only on a load without a switch-on.
_Avoid_: Launch, intro; "boot animation", "power-on" (those are the switch-on); "opening a window" (that has neighbours giving up space)

**Switch-on**:
How the desktop comes on the first time a visitor loads it in a browser session, at any address. The desktop is already in place and its picture comes up from dark, grey and soft, in under a second; the windows do not slide in. Any key, click, tap or scroll cuts it short and still does what it normally does. It plays once per session, and never for a visitor who has turned the crt effect off or with reduced motion: the desktop is simply there.
_Avoid_: Boot animation, power-on, intro, startup sequence; "the screen coming on" (a screen is what a phone shows of a step); "first appearance" (that is the windows sliding in)

**Crt effect**:
The old-screen look laid over the desktop. It is off unless the visitor has chosen to keep it: a visitor with no choice sees it once, after the switch-on, before it drains. The visitor turns it on and off with the crt toggle in the status bar, and only their own flip is remembered. The bezel is not part of it and stays either way.
_Avoid_: Filter, shader, retro mode, scanlines; "preview" (a social preview is GitHub's image)

**Drain**:
How the crt effect leaves: it dips twice, then runs out across the desktop into the crt toggle. It plays by itself shortly after the switch-on for a visitor with no saved choice, where the toggle's icon also pops with a ring, and whenever the visitor turns the effect off by hand, without the ring.
_Avoid_: Fade out, wipe, dissolve, turn-off animation

**Fill**:
The reverse of the drain: the crt effect grows back out of the crt toggle across the desktop when the visitor turns it on.
_Avoid_: Grow-out, fade in, wipe

**Turning back**:
What the windows do when the visitor undoes a step while it is still moving: the opposite flick, key or swipe, Back, closing a window that is opening, or a jump back to where the step began. The motion reverses from where the windows are, and anything waiting is dropped, except a Back or Forward, whose address has already moved. Any other input during a motion waits until it ends, and only the latest one runs (after a Back or Forward that waited).
_Avoid_: Cancel, interrupt, retarget, snap

**Project**:
A public GitHub repository that Shrujan has selected to appear on the portfolio. Nothing appears without being selected.
_Avoid_: Repo (when talking about what the visitor sees), work, piece

**Featured project**:
A project Shrujan has chosen to market in full, with a hero image, screenshots and copy. Featured projects are an ordered list that Shrujan sets by hand and that changes over time.
_Avoid_: Highlighted, pinned, showcase project

**Archive**:
The compact listing of projects that are selected but not featured. A visitor opens it on request; it is not part of the main story. A featured project that is replaced moves here.
_Avoid_: Other projects, the rest, graveyard

**Pitch**:
The one line Shrujan writes saying what a project is. Every project has one, and it is not the repository's GitHub description.
_Avoid_: Description, tagline, blurb

**Proof line**:
A full sentence in Shrujan's own voice under a featured project's pitch. A featured project has two that tell its story: the first says why he built it, what his part was and who it was for, and the second says what happened, where the project stands or what it achieved. A third may follow as a joke, which comes last and never sits inside a fact. Each is true when a visitor checks it against the project; none repeats the pitch or sells the project to its users.
_Avoid_: Bullet, feature, highlight, selling point

**Claim**:
The one statement the portfolio makes about Shrujan himself: give him a problem, not a spec, and what comes back is designs in a day, a prototype in a week and something shipped in a month. It sits on the opening, in his own voice, with no career achievement beside it. A project's statement is its pitch, not a claim.
_Avoid_: Tagline, slogan, headline, value proposition

**Positioning line**:
The role title and the claim in one sentence that can be reused off the portfolio. It names no domain and no career achievement, and says nothing about availability.
_Avoid_: Bio, elevator pitch, summary

**Hero image**:
The lead visual that represents a featured project in its window. It is always a composition, never a screenshot or recording shown on its own.
_Avoid_: Banner, cover, thumbnail

**Composition**:
A live scene written by hand for one featured project, designed around what that project should show: a site beside its app, a console and its tickets, a tiling desktop, an app flow. It is drawn from text and shapes, not from recordings, and is tiled into panes like the desktop around it, with no drawn hardware.
_Avoid_: Mockup, demo, animation, scene (when talking to a visitor)

**Share card**:
The still image shown when an address of the portfolio is shared. A featured project's share card is its composition frozen in its end state; every other address shares the site's card, the opening workspace frozen in its end state. Every share card shows the paper theme.
_Avoid_: OG image, social preview (that is GitHub's image for a repository)

**Social preview**:
The image GitHub serves for a repository when its link is shared. It is not a hero image and the portfolio never shows it.
_Avoid_: OG image, card

**Timeline**:
The portfolio's presentation of Shrujan's career, newest first, starting with the sabbatical. Each employer is one entry; a title progression at one employer stays inside that entry. An employer's entry says what Shrujan's part was, how far it reached and one thing that came of it, never a list of duties. Earlier work belongs to Education & Internships, not the timeline.
_Avoid_: Resume section, CV, experience

**Education & Internships**:
The window of the timeline workspace that sits beside the timeline: the degree as its heading, with the teaching post and every internship beneath it, hidden until the visitor opens it.
_Avoid_: Illinois section, education section, early career

**Skill bar**:
A skill Shrujan rates himself on out of ten, shown as the length of a bar with no number. The last one, Comedic Talent, is a joke and always outranks the rest; it appears in the skills window and never on the resume.
_Avoid_: Skill meter, proficiency, rating

**Resume**:
The one-page document of Shrujan's career that a visitor can download or be sent straight to. It states the same facts as the timeline and Education & Internships in the same words, wording an entry more briefly only where one page forces it, oldest entry first. It carries no jokes. It is the one part of the portfolio that stands outside the desktop.
_Avoid_: CV, resume section

**Sabbatical**:
The period from Nov 2025 to now, a break Shrujan chose after a decade of coding every day for work or class: travelling, time with family, helping friends launch their products and building projects of his own. It is both a workspace of the portfolio and the top entry of the timeline, and neither says what comes after it.
_Avoid_: Career break, gap

**Canonical address**:
The one public address the portfolio is known by, `https://shrujan.dev`. Every other address that reaches it (`www`, `http`, `shrujancheruku.github.io`) redirects there.
_Avoid_: Domain (that is the name registered at Porkbun), home URL

**Legacy site**:
The 2017 portfolio this repository originally served. Its code is kept in the repository for posterity and is not published.
_Avoid_: Old site, v1

import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useEffect, useState } from "react"
import { useForm } from "react-hook-form"
import {
  FiArrowRight,
  FiChevronDown,
  FiCopy,
  FiLayers,
  FiPlus,
  FiUsers,
} from "react-icons/fi"
import {
  setCanonical,
  setDocumentTitle,
  setNamedMeta,
} from "../utils/documentMeta"
import { parseRoomId } from "../utils/parseRoomId"

export const Route = createFileRoute("/")({ component: Home })

const steps = [
  {
    icon: FiCopy,
    title: "Invite your team",
    text: "Create a room and share its link.",
  },
  {
    icon: FiLayers,
    title: "Pick a card",
    text: "Choose a point estimate for the story.",
  },
  {
    icon: FiUsers,
    title: "Compare votes",
    text: "Reveal the cards and discuss any differences.",
  },
]

const faqs = [
  [
    "What is planning poker?",
    "Planning poker, also called scrum poker, is a way for agile teams to estimate user stories together. Everyone picks a card before the team sees the estimates. If the numbers are far apart, discuss what you each assumed and vote again.",
  ],
  [
    "How do I join a room?",
    "Open the link your teammate sent you, or paste it above. You can also enter the eight-character room ID. Choose a display name to join as a voter or observer.",
  ],
  [
    "Can I watch without voting?",
    "Yes. Choose Observer when you join to follow along without adding an estimate.",
  ],
  [
    "Do I need an account?",
    "No. Pointing Poker runs in your browser. There’s nothing to install or sign up for.",
  ],
]

function Home() {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<{ roomId: string }>()
  const navigate = useNavigate()
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState(false)

  useEffect(() => {
    setDocumentTitle("Pointing Poker | Free Planning Poker for Agile Teams")
    setNamedMeta("robots", "index,follow")
    setNamedMeta(
      "description",
      "Free online planning poker for agile teams. Estimate story points, run scrum poker sessions, and align remote teams in real time without signups.",
    )
    setCanonical("https://pointing.athlorium.com/")
  }, [])

  const openRoom = (roomId: string) =>
    navigate({ to: "/$roomId", params: { roomId } })

  const createRoom = async () => {
    setCreating(true)
    setCreateError(false)
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/rooms`, {
        method: "POST",
      })
      if (!res.ok) throw new Error("Failed to create room")
      const { roomId } = await res.json()
      await openRoom(roomId)
    } catch {
      setCreateError(true)
    } finally {
      setCreating(false)
    }
  }

  return (
    <main className="min-h-screen bg-base-100 pt-16 text-base-content">
      <section className="bg-linear-to-b from-primary/8 to-base-100 px-5 py-10 sm:py-14 md:py-20">
        <div className="mx-auto grid max-w-md items-center gap-7 md:max-w-5xl md:grid-cols-2 md:gap-10 lg:gap-20">
          <div className="text-center md:text-left">
            <div
              aria-hidden="true"
              className="mb-6 flex justify-center -space-x-2 text-2xl font-bold md:mb-8 md:justify-start md:pl-2 [&>span]:grid [&>span]:h-16 [&>span]:w-12 [&>span]:place-items-center [&>span]:rounded-lg [&>span]:shadow-md md:[&>span]:h-20 md:[&>span]:w-15"
            >
              <span className="-rotate-15 border border-primary/20 bg-base-100 text-primary">
                3
              </span>
              <span className="z-10 -translate-y-2 bg-primary text-primary-content">
                5
              </span>
              <span className="rotate-15 border border-primary/20 bg-base-100 text-primary">
                8
              </span>
            </div>
            <h1 className="text-3xl font-bold tracking-tight md:text-5xl lg:text-6xl">
              Estimate <span className="text-primary">together.</span>
            </h1>
            <p className="mt-2 text-base-content/75 md:mt-4 md:text-lg">
              Free planning poker for your team.
              <br /> No signup needed.
            </p>
          </div>

          <div className="min-w-0 md:rounded-3xl md:border md:border-base-300 md:bg-base-100 md:p-7 md:shadow-lg md:shadow-primary/5 lg:p-9">
            <button
              disabled={creating}
              className="btn btn-primary h-13 w-full rounded-xl text-base"
              type="button"
              onClick={createRoom}
            >
              {creating ? (
                <span className="loading loading-spinner" aria-hidden="true" />
              ) : (
                <FiPlus size={20} aria-hidden="true" />
              )}
              {creating ? "Creating room…" : "Create a room"}
            </button>
            {createError && (
              <p className="mt-3 text-sm" role="alert">
                Couldn’t create a room. Please try again.
              </p>
            )}
            <div className="divider my-5 text-sm text-base-content/70">
              or join an existing room
            </div>
            <form
              noValidate
              onSubmit={handleSubmit(({ roomId }) => {
                const id = parseRoomId(roomId)
                if (id && !creating) return openRoom(id)
              })}
            >
              <div className="flex gap-2">
                <input
                  {...register("roomId", {
                    validate: (value) => !!parseRoomId(value),
                  })}
                  aria-label="Room ID or link"
                  aria-invalid={!!errors.roomId}
                  aria-describedby={errors.roomId ? "room-error" : undefined}
                  placeholder="Room ID or link"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="go"
                  required
                  className="input h-12 min-w-0 flex-1 rounded-xl text-base placeholder:text-base-content/60"
                />
                <button
                  disabled={creating}
                  type="submit"
                  className="btn btn-outline btn-primary h-12 rounded-xl px-4 text-base"
                >
                  Join <FiArrowRight aria-hidden="true" />
                </button>
              </div>
              {errors.roomId && (
                <p id="room-error" role="alert" className="mt-3 text-sm">
                  Enter the 8-character room ID or paste a Pointing Poker room
                  link.
                </p>
              )}
            </form>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-md border-t border-base-300 px-5 py-8 md:max-w-5xl md:py-12">
        <h2 className="text-xl font-bold tracking-tight md:text-center md:text-2xl">
          How it works
        </h2>
        <ol className="mt-6 grid gap-5 md:grid-cols-3 md:gap-8">
          {steps.map(({ icon: Icon, title, text }) => (
            <li
              key={title}
              className="flex items-start gap-3 md:flex-col md:items-center md:text-center"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                <Icon size={19} aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-semibold">{title}</h3>
                <p className="mt-0.5 text-sm text-base-content/75">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-t border-base-300 bg-base-200/50 px-5 py-9 md:py-12">
        <div className="mx-auto max-w-md md:max-w-2xl">
          <h2 className="text-xl font-bold tracking-tight md:text-2xl">
            Planning poker FAQ
          </h2>
          <div className="mt-3 divide-y divide-base-300">
            {faqs.map(([question, answer]) => (
              <details key={question} className="group">
                <summary className="flex cursor-pointer items-center justify-between gap-4 py-4 font-medium [&::-webkit-details-marker]:hidden">
                  {question}
                  <FiChevronDown
                    className="shrink-0 group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <p className="pb-5 leading-relaxed text-base-content/75">
                  {answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </main>
  )
}

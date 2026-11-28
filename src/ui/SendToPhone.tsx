import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { bridge, type SendInfo } from '../storage/types'

/** Desktop Settings → Send books to your phone: a QR code for a page on the home Wi-Fi. */
export function SendToPhone() {
  const send = bridge()?.send
  const [info, setInfo] = useState<SendInfo>({ running: false })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => { void send?.status().then(setInfo) }, [send])
  if (!send) return null
  const start = async () => {
    setBusy(true); setErr(null)
    try {
      const i = await send.start()
      if (!i.running) setErr('This computer isn’t on a network. Connect to your Wi-Fi and try again.')
      setInfo(i)
    } catch { setErr('Couldn’t start. Try again.') } finally { setBusy(false) }
  }
  const stop = async () => { setBusy(true); try { setInfo(await send.stop()) } finally { setBusy(false) } }
  return (
    <>
      <h3 className="group-title">Send books to your phone</h3>
      <div className="group card send" role="group" aria-label="Send books to your phone">
        <AnimatePresence mode="wait" initial={false}>
          {info.running && info.url ? (
            <motion.div key="on" className="send-on" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ duration: 0.18 }}>
              <div className="send-qr" data-testid="send-qr" dangerouslySetInnerHTML={{ __html: info.qr ?? '' }} />
              <ol className="send-steps">
                <li>Your iPhone needs to be on the same Wi-Fi.</li>
                <li>Point the iPhone Camera at the code and open the link.</li>
                <li>Tap <b>Download</b> on a book (or <b>All</b> for a series). It goes to Files › Downloads.</li>
                <li>In Rd Only on the phone, tap Import and pick the files. Books from this computer get your place back.</li>
              </ol>
              <p className="send-url"><span className="dim">Or type:</span> <code data-testid="send-url">{info.url}</code></p>
              {!!info.others?.length && <p className="dim send-note">Not loading? Try {info.others.map((u) => <code key={u}>{u}</code>)}</p>}
              <p className="dim send-note">If Windows asks, allow Rd Only on private networks. This turns itself off after 30 minutes without use.</p>
              <button type="button" className="keycap" onClick={() => void stop()} disabled={busy}>Stop</button>
            </motion.div>
          ) : (
            <motion.div key="off" className="send-off" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
              <p>Download books from this computer onto your iPhone over your home Wi-Fi. Nothing goes to the internet.</p>
              {err && <p role="alert" className="acct-err">{err}</p>}
              <button type="button" className="keycap primary" onClick={() => void start()} disabled={busy}>Start</button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  )
}

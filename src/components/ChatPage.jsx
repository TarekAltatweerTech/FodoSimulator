import { useState, useEffect, useCallback } from 'react'
import PhoneChat from './PhoneChat.jsx'
import { getConversations } from '../api.js'

export default function ChatPage({ auth, userName, onBack }) {
  const [conversations, setConversations] = useState([])
  const [loadingList, setLoadingList] = useState(true)

  // `sessionKey` forces PhoneChat to remount when the user switches conversation
  // or starts a new one. `activeId` is the conversation currently shown (null = new).
  const [activeId, setActiveId] = useState(null)
  const [sessionKey, setSessionKey] = useState('new-0')

  const refreshList = useCallback(async () => {
    try {
      const res = await getConversations({ token: auth.token })
      // getSuccessPagination puts the array directly in `data` (not data.data).
      setConversations(Array.isArray(res) ? res : res?.data || [])
    } catch {
      /* keep whatever we had */
    } finally {
      setLoadingList(false)
    }
  }, [auth.token])

  useEffect(() => {
    refreshList()
  }, [refreshList])

  function openConversation(id) {
    if (id === activeId) return
    setActiveId(id)
    setSessionKey(`conv-${id}`)
  }

  function startNew() {
    setActiveId(null)
    setSessionKey(`new-${Date.now()}`)
  }

  // A brand-new conversation just got an id from the server: highlight it and
  // refresh the list — without remounting (sessionKey stays the same).
  function handleCreated(id) {
    setActiveId(id)
    refreshList()
  }

  return (
    <div className="chatpage">
      <div className="chatpage__bar">
        <button className="chatpage__back" onClick={onBack}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path d="M10 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          رجوع للمطبخ
        </button>
        <span className="chatpage__title">محادثة كوتش فودو</span>
      </div>

      <div className="chatpage__inner">
        <div className="phone-stage">
          <div className="phone-stage__halo" />
          <PhoneChat
            key={sessionKey}
            auth={auth}
            userName={userName}
            conversationId={activeId}
            conversations={conversations}
            activeId={activeId}
            loadingList={loadingList}
            onSelectConversation={openConversation}
            onNewConversation={startNew}
            onCreated={handleCreated}
            onActivity={refreshList}
          />
        </div>
      </div>
    </div>
  )
}

import { useState } from 'react'
import { ReadingOptions } from '@/app/components/ReadingOptions'
import { DeleteAccount } from '@/app/components/settings/DeleteAccount'
import { NameForm } from '@/app/components/settings/NameForm'
import { SettingsSection } from '@/app/components/settings/SettingsSection'
import { SoundSwitch } from '@/app/components/settings/SoundSwitch'
import { InviteTeacherDialog } from '@/app/components/teacher/InviteTeacherDialog'
import { signOut } from '@/lib/auth'
import type { Profile } from '@/lib/profiles'
import { viewingAs } from '@/lib/viewAs'

/** /settings for teachers: their name, how the app looks and sounds, help, and their account. */
export function TeacherSettings({
  profile,
  classCount,
  onProfileChange,
  onTour,
}: {
  profile: Profile
  classCount: number
  onProfileChange: (profile: Profile) => void
  onTour: () => void
}) {
  const [inviting, setInviting] = useState(false)
  return (
    <div className="column settings">
      <header className="title-row">
        <h1 className="greeting">Settings</h1>
        <p className="lede">
          These are for your account. A class has its own Settings tab on its page.
        </p>
      </header>
      <SettingsSection title="Your name" note="Students see it on their class cards.">
        <NameForm profile={profile} onChanged={onProfileChange} />
      </SettingsSection>
      <SettingsSection title="Reading and sound" note="Saved on this device.">
        <ReadingOptions />
        <SoundSwitch />
      </SettingsSection>
      <SettingsSection title="Help" note="A two-minute walk around a class page.">
        <button type="button" className="button button--secondary" onClick={onTour}>
          Take the tour
        </button>
      </SettingsSection>
      <SettingsSection
        title="Other teachers"
        note="A colleague needs an invite code to make a teacher account."
      >
        <button
          type="button"
          className="button button--secondary"
          onClick={() => setInviting(true)}
        >
          Invite a teacher
        </button>
      </SettingsSection>
      <SettingsSection title="Sign out" note="Your classes stay as they are.">
        <button type="button" className="button button--secondary" onClick={() => void signOut()}>
          Sign out
        </button>
      </SettingsSection>
      {!viewingAs() && (
        <SettingsSection
          title="Delete account"
          note="Deletes your classes with it. It can’t be undone."
          danger
        >
          <DeleteAccount
            loses={[
              classCount === 0
                ? 'Your account and question sets'
                : `${classCount === 1 ? 'Your class' : `All ${classCount} of your classes`}, with every game in ${classCount === 1 ? 'it' : 'them'}`,
              ...(classCount === 0
                ? []
                : [
                    'Every student’s scores and answers in those games',
                    'The class reef and everything on it',
                    'Your question sets and saved questions',
                  ]),
            ]}
            keeps="Students keep their own accounts."
          />
        </SettingsSection>
      )}
      {inviting && <InviteTeacherDialog onClose={() => setInviting(false)} />}
    </div>
  )
}

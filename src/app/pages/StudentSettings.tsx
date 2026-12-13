import { ReadingOptions } from '@/app/components/ReadingOptions'
import { DeleteAccount } from '@/app/components/settings/DeleteAccount'
import { NameForm } from '@/app/components/settings/NameForm'
import { SettingsSection } from '@/app/components/settings/SettingsSection'
import { SoundSwitch } from '@/app/components/settings/SoundSwitch'
import { signOut } from '@/lib/auth'
import type { Profile } from '@/lib/profiles'
import { viewingAs } from '@/lib/viewAs'

/** /settings for students: their name, how Koral looks and sounds, the tour, and their account. */
export function StudentSettings({
  profile,
  onProfileChange,
  onTour,
}: {
  profile: Profile
  onProfileChange: (profile: Profile) => void
  onTour: () => void
}) {
  return (
    <main className="column student-home settings">
      <header className="title-row">
        <h1 className="greeting">Settings</h1>
      </header>
      <SettingsSection
        title="Your name"
        note="Classmates see your first name and one letter, like Ana P."
      >
        {profile.name_locked ? (
          <p>
            <strong>{profile.display_name}</strong>
            <br />
            <span className="muted">
              Your teacher set your name. Ask them if it needs to change.
            </span>
          </p>
        ) : (
          <NameForm profile={profile} onChanged={onProfileChange} />
        )}
      </SettingsSection>
      <SettingsSection title="Reading" note="Pick the letters that are easiest for you.">
        <ReadingOptions />
      </SettingsSection>
      <SettingsSection title="Sound">
        <SoundSwitch />
      </SettingsSection>
      <SettingsSection title="Help" note="A quick look around Koral.">
        <button type="button" className="button button--secondary" onClick={onTour}>
          Take the tour
        </button>
      </SettingsSection>
      <SettingsSection title="Sign out" note="Your scores and coins are saved.">
        <button type="button" className="button button--secondary" onClick={() => void signOut()}>
          Sign out
        </button>
      </SettingsSection>
      {!viewingAs() && (
        <SettingsSection
          title="Delete account"
          note="Ask your teacher or a grown-up at home first."
          danger
        >
          <DeleteAccount
            loses={[
              'Your scores in every class',
              'Your coins and everything you bought',
              'Your stars and badges',
            ]}
            keeps="Things you added to a class reef stay, without your name."
          />
        </SettingsSection>
      )}
    </main>
  )
}

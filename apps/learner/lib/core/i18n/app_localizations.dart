import 'package:flutter/material.dart';

import '../api/api_client.dart';
import 'local_vietnamese.dart';

class AppLocalizations {
  const AppLocalizations(this.locale, this.entries);
  final Locale locale;
  final Map<String, String> entries;

  static const _englishFallback = <String, String>{
    'practice-result-overview-tab': 'Overview',
    'practice-result-details-tab': 'Details',
    'common-loading-content': 'Loading content…',
    'notifications-unread-count': '{count} unread notifications',
    'notifications-empty-hint':
        'Practice and recruitment updates will appear here.',
    'auth-intro-title': 'Welcome back',
    'auth-intro-register-title': 'Get ready for your next opportunity',
    'auth-intro-hint':
        'Practice your interview skills and take your next step with confidence.',
    'common-refresh': 'Refresh now',
    'common-auto-refresh': 'Auto refresh',
    'common-seconds': 'seconds',
    'common-clear': 'Clear search',
    'common-you': 'You',
    'common-later': 'Later',
    'common-agree': 'Agree',
    'home-highlight-job': 'Open opportunities',
    'home-week-summary': '{count} sessions completed this week',
    'home-week-title': 'This week',
    'home-practice-heading': 'Ready for your next interview?',
    'home-practice-description':
        'Build confidence with a practice session tailored to your experience.',
    'home-practice-presentation': 'Presentation practice',
    'jobs-page-title': 'Opportunities for you',
    'jobs-detail-title': 'Job details',
    'jobs-page-description': 'Explore roles that fit your profile.',
    'jobs-matches-title': 'Roles matching your CV',
    'jobs-ai-analysis': 'AI matching',
    'practice-room-title': 'AI practice room',
    'practice-room-description':
        'Practice interviews and presentations with your own profile.',
    'practice-mode-helper': 'Choose a format, then select a document.',
    'practice-mode-interview-short-title': 'Interview',
    'practice-mode-interview-short': 'Based on your CV',
    'practice-mode-presentation-short-title': 'Presentation',
    'practice-mode-presentation-short': 'Practice delivery',
    'practice-source-heading': 'Practice document',
    'practice-source-choose': 'Choose CV/PDF',
    'practice-source-helper':
        'Choose a saved PDF or pick one from your device.',
    'practice-source-pick-helper': 'Where would you like to get the PDF?',
    'practice-source-my-documents': 'My CV/PDF',
    'practice-source-my-documents-helper':
        'Choose a document already saved here',
    'practice-source-device': 'Choose from device',
    'practice-source-device-helper': 'Select a PDF from your phone or tablet',
    'practice-source-no-documents':
        'No saved PDFs yet. Choose a file from your device.',
    'practice-start-button': 'Start practice',
    'practice-flow-upload-presentation-hint':
        'Choose a presentation PDF to start practicing.',
    'practice-live-label': 'IN PROGRESS',
    'practice-resume-title': 'Resume your session',
    'practice-progress-title': 'Your practice progress',
    'practice-recent-title': 'Recent sessions',
    'practice-session-interview-completed': 'Interview · Completed',
    'practice-session-presentation-completed': 'Presentation · Completed',
    'practice-interview-description':
        'Answer interview questions based on your CV.',
    'practice-presentation-description':
        'Practice presenting ideas clearly and confidently.',
    'practice-questions-short': 'questions',
    'inbox-recruiter-subtitle': 'Conversation with the recruiter',
    'notifications-filter-all': 'All',
    'notifications-filter-unread': 'Unread',
    'notifications-filter-jobs': 'Jobs',
    'notifications-filter-practice': 'Practice',
    'profile-page-title': 'Profile & settings',
    'profile-page-hint': 'Manage your profile, CVs and privacy preferences.',
    'profile-not-provided': 'Not added yet',
    'profile-learner-label': 'Learner account',
    'profile-career-group': 'Career profile',
    'profile-preferences-group': 'App preferences',
    'profile-data-group': 'Privacy & data',
    'profile-personal-hint': 'Your name, contact details and introduction',
    'profile-public-settings-hint':
        'What recruiters can see and who can message you',
    'profile-ai-data-title': 'AI & research data',
    'profile-ai-data-hint': 'Choose how your data is used for AI and research',
    'profile-ai-data-description':
        'Each permission is independent. Allowing AI does not automatically allow research use.',
    'profile-edit-hint':
        'Recruiters only see the information you choose to share.',
    'profile-unsaved-hint': 'You have unsaved changes.',
    'profile-cv-library': '{count} uploaded CVs',
    'profile-add-another-cv': 'Upload another CV',
    'profile-upload-error': 'Could not upload your CV. Please try again.',
    'profile-delete-cv-error': 'Could not delete this CV. Please try again.',
    'profile-sign-out-confirm':
        'Sign out of this account? You can sign in again to continue practicing.',
    'profile-sign-out-error': 'Could not sign out. Please try again.',
    'profile-personal-info': 'Personal information',
    'profile-display-name': 'Display name',
    'profile-phone-number': 'Phone number',
    'profile-short-bio': 'About you',
    'profile-save': 'Save profile',
    'language-title': 'App language',
    'language-description': 'Choose the language used in the app.',
    'profile-public-title': 'Privacy and public profile',
    'profile-public-description':
        'Choose what recruiters can see and how your data may be used.',
    'profile-privacy-summary': 'Visibility and data-use preferences',
    'profile-show-email': 'Show email on my profile',
    'profile-show-email-hint': 'Recruiters can see your email address.',
    'profile-show-bio': 'Show my introduction',
    'profile-show-bio-hint': 'Make your introduction visible to recruiters.',
    'profile-show-cv': 'Show my CV to recruiters',
    'profile-show-cv-hint': 'Recruiters can view your uploaded CV.',
    'profile-accept-messages': 'Allow recruiter messages',
    'profile-accept-messages-hint':
        'Recruiters can start a conversation with you.',
    'profile-research-consent': 'Allow research use of my data',
    'profile-research-consent-hint':
        'Allow eligible data to be used for research. You can change this later.',
    'profile-ai-text-title': 'Allow external AI to process text',
    'profile-ai-text-hint':
        'CV and answer text may be sent to the configured AI after you agree. Images, video, audio, and face data are not sent.',
    'profile-ai-face-title': 'Use face cues in readiness scoring',
    'profile-ai-face-hint':
        'On-device face direction and posture cues may affect your readiness score. You can turn this off at any time.',
    'profile-ai-text-confirm-title': 'Allow text processing by Gemini?',
    'profile-ai-text-confirm-description':
        'When enabled, needed CV and answer text may be sent from the server to Gemini for question generation, CV analysis, content scoring, or post-practice chat. Direct identifying details are reduced before sending. Images, video, audio, and face data are not sent.',
    'profile-ai-face-confirm-title': 'Allow face cues to affect your score?',
    'profile-ai-face-confirm-description':
        'When enabled, aggregated expression cues processed on your device may contribute to delivery and readiness scores. Individual expression labels are not shared with recruiters. You can turn this off at any time.',
    'profile-personal-cv': 'My CV',
    'profile-cv-empty': 'No CV uploaded',
    'profile-add-cv-hint': 'Upload a CV to use it in your practice sessions.',
    'profile-upload-cv': 'Upload CV',
    'profile-replace-cv': 'Replace CV',
    'profile-cv-ready': 'Ready',
    'profile-cv-failed': 'Could not process this file',
    'auth-sign-out': 'Sign out',
    'auth-confirm-password': 'Confirm password',
    'auth-create-account': 'Create account',
    'auth-display-name': 'Full name',
    'auth-email': 'Email address',
    'auth-password': 'Password',
    'auth-password-minimum': 'Password must be at least 6 characters.',
    'auth-show-password': 'Show password',
    'auth-creating-account': 'Creating account…',
    'auth-sign-in': 'Sign in',
    'auth-signing-in': 'Signing in…',
    'common-about': 'About',
    'common-cancel': 'Cancel',
    'common-close': 'Close',
    'common-error': 'Something went wrong',
    'common-success': 'Success',
    'common-contact': 'Contact',
    'common-filter': 'Filter',
    'common-loading-workspace': 'Loading the app…',
    'common-notifications': 'Notifications',
    'common-processing': 'Processing…',
    'common-retry': 'Try again',
    'common-see-all': 'See all',
    'common-something-went-wrong': 'Something went wrong. Please try again.',
    'errors-display-name-minimum': 'Name must be at least 2 characters.',
    'errors-invalid-email': 'Enter a valid email address.',
    'errors-load-public-profile': 'Could not load the public profile.',
    'errors-password-mismatch': 'The passwords do not match.',
    'home-greeting': 'Hello, {name}',
    'home-jobs-hint': 'Find roles that match your skills.',
    'home-no-new-roles': 'No new opportunities yet',
    'home-points': '{value} points',
    'home-ranking-hint':
        'Complete a scored practice session to appear on the leaderboard.',
    'home-ranking-warming-up': 'Your journey starts here',
    'home-sessions': '{count} sessions',
    'inbox-conversation': 'Conversation',
    'inbox-dock-hint': 'Message recruiters about your applications.',
    'inbox-attach-image': 'Send image',
    'inbox-image': 'Image',
    'inbox-image-limit': 'Send up to 4 images in one message.',
    'inbox-image-too-large': 'Each image must be 8 MB or smaller.',
    'inbox-image-picker-error': 'Could not open photos. Please try again.',
    'inbox-no-messages':
        'No messages yet. Say hello to start the conversation.',
    'inbox-send-image-error': 'Message not sent. Please try again.',
    'inbox-start-conversation': 'Start a conversation',
    'inbox-write-message': 'Write a message…',
    'jobs-about-role': 'About this role',
    'jobs-add-cv-match': 'Compare your CV',
    'jobs-match-cv-short': 'Match CV',
    'jobs-practice-short': 'Practice',
    'jobs-application-sent': 'Application submitted',
    'jobs-applied-hint': 'You have applied for this role.',
    'jobs-apply-without-interview': 'Apply now',
    'jobs-choose-practice-mode': 'Choose a practice format',
    'jobs-compatibility-score': 'CV match',
    'jobs-cv-evidence': 'Evidence from your CV',
    'jobs-empty-message': 'Try changing your search or filters.',
    'jobs-empty-title': 'No matching opportunities found',
    'jobs-filter-all': 'All',
    'jobs-filter-business': 'Business',
    'jobs-filter-marketing': 'Marketing',
    'jobs-filter-technology': 'Technology',
    'jobs-matched-skills': 'Matching skills',
    'jobs-missing-skills': 'Skills to build',
    'jobs-my-applications': 'My applications',
    'jobs-no-required-skills': 'This role does not list required skills.',
    'jobs-preferred-skills': 'Preferred skills',
    'jobs-required-skills': 'Required skills',
    'jobs-score-context': 'Role fit {score}% · weight {weight}%',
    'jobs-score-preferred': 'Preferred skills {score}% · weight {weight}%',
    'jobs-score-required': 'Required skills {score}% · weight {weight}%',
    'jobs-search-placeholder': 'Search by role or skill…',
    'live-camera-completion-failed': 'Could not finish the practice session.',
    'live-camera-empty-answer': 'Answer the question before continuing.',
    'live-camera-exit-action': 'Leave practice',
    'live-camera-exit-message':
        'Leaving ends this practice session and deletes its answers.',
    'live-camera-exit-title': 'Leave this practice session?',
    'live-camera-transcript-hint':
        'Review and edit the recognized text before saving.',
    'live-camera-transcript-title': 'Recognized text',
    'nav-home': 'Home',
    'nav-inbox': 'Inbox',
    'nav-jobs': 'Jobs',
    'nav-practice': 'Practice',
    'nav-profile': 'Profile',
    'notifications-mark-all-read': 'Mark all as read',
    'practice-ai-preparing': 'Preparing questions…',
    'practice-building-set': 'Creating your question set…',
    'practice-choose-format': 'Choose a practice format',
    'practice-duration': 'Session length',
    'practice-duration-minutes': '{minutes} min',
    'practice-question-count': 'Number of questions',
    'practice-result-back-to-practice': 'Back to practice',
    'practice-result-breakdown': 'Score breakdown',
    'practice-result-coaching': 'Feedback',
    'practice-result-focus-areas': 'Areas to improve',
    'practice-result-media-hint':
        'Voice and camera signals are analyzed on this device when available.',
    'practice-result-media-title': 'Voice and camera analysis',
    'practice-result-strengths': 'Strengths',
    'practice-result-title': 'Practice results',
    'practice-result-vision': 'Camera analysis',
    'practice-result-voice': 'Voice analysis',
    'practice-review-written': 'Review your answers',
    'practice-start-session': 'Start practicing',
    'profile-no-public-cv': 'No public CV available.',
    'profile-public-cv': 'Public CV',
    'errors-network':
        'Could not connect to the server. Check your connection and try again.',
    'errors-session-expired': 'Your session has expired. Please sign in again.',
    'errors-pdf-size': 'Choose a PDF file smaller than 20 MB.',
    'errors-login': 'The email address or password is incorrect.',
    'errors-account-role':
        'This account is for learners. Please use the recruiter or admin portal instead.',
    'errors-coaching-save':
        'Could not save practice feedback. Please try again.',
    'live-camera-resume-error': 'Could not resume practice. Try again.',
    'live-camera-no-camera':
        'No camera was found. Check camera access and try again.',
    'live-camera-camera-permission':
        'Camera access is needed for camera feedback. Allow access or continue with text practice.',
    'live-camera-camera-start-error':
        'Could not start the camera. You can continue with text practice or try again.',
    'live-camera-open-error':
        'Could not open the camera. You can continue with text practice.',
    'live-camera-speech-start-error':
        'Could not start speech recognition. You can type your answer instead.',
    'live-camera-speech-stop-error':
        'Could not stop speech recognition. Try again.',
    'live-camera-camera-toggle-error':
        'Could not change the camera state. Try again.',
    'profile-save-success': 'Your profile has been saved.',
    'profile-save-error': 'Could not save your profile. Please try again.',
    'profile-privacy-save-error':
        'Could not save this choice. Please try again.',
    'home-add-cv': 'Add a CV',
    'home-brand-label': 'UEF UNIVERSITY',
    'home-practice-interview-title': 'AI interview practice',
    'home-practice-interview-subtitle': 'Practice with the STAR method',
    'home-practice-presentation-subtitle': 'Present a project clearly',
    'home-week-activity-count':
        '{count} sessions · {days} of 7 days with practice',
    'home-leaderboard-title': 'Skills leaderboard',
    'home-leaderboard-view-all': 'View top 50 →',
    'home-greeting-hint': 'What would you like to practice today?',
    'home-resume-hint': 'You have a practice session in progress.',
    'home-resume-title': 'Resume practice',
    'home-resume-description': 'Return to your current question.',
    'home-resume-action': 'Resume practice',
    'home-interview-action': 'Start',
    'home-week-empty': 'Start a session to mark your first practice day.',
    'home-jobs-title': 'Jobs for you',
    'practice-document-not-ready': 'This document is not ready yet.',
    'practice-session-not-ready': 'This practice session is not ready yet.',
    'practice-chat-load-error': 'Could not load chat history. Try again.',
    'practice-chat-send-error': 'Could not send your message. Try again.',
    'practice-chat-delete-title': 'Delete chat history?',
    'practice-chat-delete-description':
        'Messages from this practice session will be removed from your account.',
    'practice-chat-delete-error': 'Could not delete chat history.',
    'common-delete': 'Delete',
    'document-delete-title': 'Delete document?',
    'document-delete-confirm':
        'Are you sure you want to delete {filename}? It will be removed from your account.',
    'practice-result-score-composition': 'How your score is calculated',
    'practice-result-content-weight': 'Content {weight}%',
    'practice-result-delivery-weight': 'Delivery {weight}%',
    'practice-result-target-weight':
        'Target: {content}% content, {delivery}% delivery',
    'practice-result-face-detection-confidence':
        'A face was detected in {percent}% of camera frames.',
    'practice-result-insufficient-content-only':
        'There is not enough data to assess delivery. The current score covers content only.',
    'inbox-search-empty-message':
        'Try a recruiter, job title, or a word from the conversation.',
    'inbox-search-empty-title': 'No conversations found',
    'inbox-search-placeholder': 'Search recruiters or roles',
    'inbox-you-prefix': 'You:',
    'live-camera-focus-unavailable': 'Face not detected',
    'live-camera-focus-good': 'Facing the camera',
    'live-camera-focus-away': 'Try facing the camera',
    'live-camera-focus-posture': 'Head movement is high',
    'live-camera-expression-prefix': 'Expression:',
    'live-camera-expression-uncertain': 'not recognized clearly',
    'live-camera-expression-angry': 'tense',
    'live-camera-expression-disgust': 'uncomfortable',
    'live-camera-expression-fear': 'anxious',
    'live-camera-expression-happy': 'happy',
    'live-camera-expression-sad': 'subdued',
    'live-camera-expression-surprise': 'surprised',
    'live-camera-expression-neutral': 'focused',
    'live-camera-filler-count': 'Fillers {count}',
    'live-camera-speech-rate': '{rate} wpm',
    'live-camera-transcript-tap-mic':
        'Tap the microphone to start transcribing.',
    'live-camera-tap-to-speak': 'Tap to speak',
    'live-camera-stop-speaking': 'Stop recording',
    'live-camera-end-early': 'End session early and view analysis',
    'live-camera-finish': 'Finish practice',
    'live-camera-question-progress': 'Question {current} of {total}',
    'live-camera-live': 'LIVE',
    'live-camera-camera-pending': 'CAMERA',
    'live-camera-camera-preparing': 'Preparing camera…',
    'live-camera-camera-paused': 'Camera paused',
    'live-camera-listening': 'Listening',
    'live-camera-presence-note':
        'Cues use face direction and posture; they do not assess emotions.',
    'practice-result-presence-title': 'Interview presence cues',
    'practice-result-presence-hint':
        'Visual guidance about face direction and posture, not an emotion assessment.',
    'practice-result-focus-good': 'Facing the camera steadily',
    'practice-result-focus-work': 'Try facing the camera',
    'practice-result-posture-good': 'Steady posture',
    'practice-result-posture-work': 'Try keeping a steady posture',
    'live-camera-model-pending': 'Preparing on-device analysis…',
    'practice-flow-title': 'Practice with AI',
    'practice-flow-description':
        'Choose a CV or PDF, then practice one-on-one.',
    'practice-flow-step-document': 'CV',
    'practice-flow-step-settings': 'Setup',
    'practice-flow-step-practice': 'Practice',
    'practice-flow-upload-hint':
        'PDF up to 20 MiB. AI uses it to tailor your questions.',
    'practice-flow-document-ready': 'Ready',
    'practice-flow-document-failed': 'Could not read this file',
    'practice-flow-document-empty': 'No document selected',
    'practice-flow-document-processing': 'Analyzing document',
    'practice-flow-change-document': 'Replace PDF',
    'practice-flow-select-document': 'Choose a file',
    'practice-flow-configure': 'Set up an interview',
    'practice-flow-upload-and-start': 'Upload a CV to get started',
    'practice-source-cv': 'Interview CV',
    'practice-source-presentation': 'Presentation PDF',
    'practice-resume-session': 'Resume practice',
    'practice-resume-progress': 'Question {current} of {total}',
    'practice-upload-cv': 'Upload a CV',
    'practice-upload-presentation': 'Upload slides to get started',
    'practice-setup-heading': 'Choose your practice settings',
    'practice-setup-title': 'Practice setup',
    'practice-setup-description':
        'Questions are generated from the selected document.',
    'practice-setup-continue': 'Continue · {count} questions · {minutes} min',
    'practice-question-count-label': '{count} questions',
    'practice-document-status-ready': '{name} · Ready',
    'practice-document-status-pending': '{name} · Processing',
    'practice-language': 'Language',
    'practice-setup-privacy':
        'Camera and microphone are used only during practice. Face signals are analyzed on your device; speech is converted to text for your answers.',
    'practice-device-check-title': 'Check your device',
    'practice-device-back-to-setup': 'Back to setup',
    'practice-device-camera': 'Camera',
    'practice-device-microphone': 'Microphone',
    'practice-device-working': 'Checking…',
    'practice-device-not-checked': 'Not tested',
    'practice-device-ready': 'Ready',
    'practice-device-unavailable': 'Unavailable',
    'practice-device-camera-note':
        'Frames are analyzed on this device. Video is not uploaded.',
    'practice-device-continue': 'Start practice',
    'practice-device-text-only': 'Continue with text',
    'practice-device-retry': 'Check again',
    'practice-device-error-camera':
        'Camera is unavailable. You can continue without expression feedback.',
    'practice-device-error-microphone':
        'Microphone is unavailable. You can type your answers instead.',
    'practice-device-test-microphone': 'Test microphone',
    'practice-device-sample-hint': 'Recognized:',
    'practice-result-new-session': 'Start another practice',
    'practice-result-coach-title': 'Your AI Coach',
    'practice-result-coach-tab': 'AI Coach',
    'practice-result-coach-context': 'Ask about your score or next steps.',
    'practice-result-coach-empty':
        'Ask what to improve first, or choose a prompt below.',
    'practice-result-coach-input': 'Message your AI Coach',
    'practice-result-coach-prompt-score': 'Explain my score',
    'practice-result-coach-prompt-star': 'Give me a STAR example',
    'practice-result-coach-prompt-practice': 'Practice this answer',
    'practice-result-chat-after-complete':
        'Finish the practice first. Your coach will be ready after scoring.',
    'practice-result-chat-evaluation-failed':
        'Scoring is not ready yet. Retry the evaluation to ask your coach.',
    'practice-result-chat-waiting':
        'Your coach will be ready when scoring is complete.',
    'practice-result-chat-delete': 'Delete chat history',
    'practice-result-chat-send': 'Send message',
    'practice-result-answer-saved': 'Answer saved',
    'practice-result-answer-missing': 'No saved answer',
    'practice-result-answer-missing-hint':
        'No answer was saved for this question.',
    'inbox-empty-message':
        'Your conversations with recruiters will appear here.',
    'inbox-empty-title': 'No conversations yet',
    'inbox-seen': 'Seen',
    'inbox-sent': 'Sent',
    'jobs-below-threshold-message':
        'Build your profile to improve your match for this role.',
    'jobs-eligible-message': 'Your profile meets this role’s requirements.',
    'jobs-keep-improving': 'Keep improving your profile',
    'jobs-matching': 'Comparing your CV…',
    'jobs-strong-match': 'Strong CV match',
    'live-camera-camera-off': 'Turn camera on',
    'live-camera-camera-on': 'Turn camera off',
    'live-camera-save-answer': 'Save answer',
    'live-camera-submit-answer': 'Submit answer',
    'live-camera-start-listening': 'Start speech recognition',
    'live-camera-stop-listening': 'Stop speech recognition',
    'notifications-caught-up': 'You are all caught up.',
    'notifications-no-matches': 'There are no notifications in this category.',
    'practice-interview-mode': 'Interview',
    'practice-presentation-mode': 'Presentation',
    'practice-result-failed': 'Evaluation incomplete',
    'practice-result-failed-description':
        'We could not evaluate this session. You can try again later.',
    'practice-result-processing': 'Preparing your results…',
    'practice-result-processing-description':
        'Your answers are being evaluated. This page will update when the results are ready.',
    'practice-result-ready': 'Results are ready',
  };

  String t(String key, [Map<String, Object> values = const {}]) {
    var value = entries[key] ??
        (locale.languageCode == 'vi'
            ? localVietnameseCatalog[key]
            : _englishFallback[key]) ??
        key;
    values.forEach((name, replacement) =>
        value = value.replaceAll('{$name}', '$replacement'));
    return value;
  }

  String errorMessage(String? rawMessage) {
    final message = rawMessage?.trim().replaceFirst(
              RegExp(r'^(ApiException|Exception):\s*'),
              '',
            ) ??
        '';
    if (message.isEmpty) return t('common-something-went-wrong');
    final containsVietnamese =
        RegExp(r'[\u00C0-\u024F\u1E00-\u1EFF]').hasMatch(message);
    if (locale.languageCode == 'en') {
      return containsVietnamese ? t('common-something-went-wrong') : message;
    }
    if (containsVietnamese) return message;
    final normalized = message.toLowerCase();
    if (normalized.contains('socketexception') ||
        normalized.contains('connection refused') ||
        normalized.contains('failed host lookup') ||
        normalized.contains('timed out') ||
        normalized.contains('network is unreachable')) {
      return t('errors-network');
    }
    if (normalized.contains('pdf') &&
        (normalized.contains('20 mib') ||
            normalized.contains('at most') ||
            normalized.contains('between 1 byte'))) {
      return t('errors-pdf-size');
    }
    if (normalized.contains('this mobile app is for learner accounts')) {
      return t('errors-account-role');
    }
    if (normalized.contains('session expired') ||
        normalized.contains('unauthorized') ||
        normalized.contains('401')) {
      return t('errors-session-expired');
    }
    if (normalized.contains('invalid credentials') ||
        normalized.contains('invalid email or password') ||
        normalized.contains('email or password is incorrect') ||
        normalized.contains('wrong password')) {
      return t('errors-login');
    }
    if (normalized.contains('coaching realtime') ||
        normalized.contains('realtime coaching') ||
        normalized.contains('real-time coaching')) {
      return t('errors-coaching-save');
    }
    return t('common-something-went-wrong');
  }

  static AppLocalizations of(BuildContext context) =>
      Localizations.of<AppLocalizations>(context, AppLocalizations)!;
}

extension AppLocalizationContext on BuildContext {
  String tr(String key, [Map<String, Object> values = const {}]) =>
      AppLocalizations.of(this).t(key, values);
}

class AppLocalizationsDelegate extends LocalizationsDelegate<AppLocalizations> {
  const AppLocalizationsDelegate(this.api);
  final ApiClient api;

  @override
  bool isSupported(Locale locale) => ['en', 'vi'].contains(locale.languageCode);

  @override
  Future<AppLocalizations> load(Locale locale) async {
    final bundledEntries = locale.languageCode == 'vi'
        ? localVietnameseCatalog
        : const <String, String>{};
    try {
      final catalog = await api.translationCatalog(locale.languageCode);
      return AppLocalizations(locale, {...bundledEntries, ...catalog.entries});
    } catch (_) {
      return AppLocalizations(locale, bundledEntries);
    }
  }

  @override
  bool shouldReload(AppLocalizationsDelegate old) => old.api != api;
}

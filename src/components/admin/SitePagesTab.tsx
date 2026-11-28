import React, { useEffect, useState } from 'react';
import { Loader2, Plus, Save, Trash2 } from 'lucide-react';
import { adminApi } from '../../services/adminApi';
import type { SiteSettings, SocialPlatform } from '../../types/cms';
import { ImageUploadField } from './ImageUploadField';

interface SitePagesTabProps {
  settings: SiteSettings;
  canEdit: boolean;
  onSaved: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

type SectionKey =
  | 'hero'
  | 'story'
  | 'whoweare'
  | 'stats_workflow'
  | 'page_heroes'
  | 'about_page'
  | 'contact_whatsapp_socials';

export const SitePagesTab: React.FC<SitePagesTabProps> = ({
  settings,
  canEdit,
  onSaved,
  onNotify,
}) => {
  const [draft, setDraft] = useState<SiteSettings>(() => JSON.parse(JSON.stringify(settings)));
  const [section, setSection] = useState<SectionKey>('hero');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(JSON.parse(JSON.stringify(settings)));
  }, [settings]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await adminApi.saveSettings(draft);
      await onSaved();
      onNotify('Site settings saved permanently.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const sectionButtons: { key: SectionKey; label: string }[] = [
    { key: 'hero', label: 'Home Hero' },
    { key: 'story', label: 'Watch Our Story' },
    { key: 'whoweare', label: 'Who We Are & Ecosystem' },
    { key: 'stats_workflow', label: 'Stats & Workflow' },
    { key: 'page_heroes', label: 'All Page Heroes' },
    { key: 'about_page', label: 'About Us & Leadership' },
    { key: 'contact_whatsapp_socials', label: 'Contact, WhatsApp & Socials' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-neutral-900">
            Site Content, Page Heroes &amp; Global Settings
          </h2>
          <p className="text-sm text-neutral-500">
            Customize headlines, hero banners, Watch Our Story media, WhatsApp bubbles, contact info, and social links.
          </p>
        </div>
        <button
          type="button"
          disabled={!canEdit || saving}
          onClick={handleSave}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E51B2A] text-white text-xs font-bold hover:bg-[#c81529] transition-colors disabled:opacity-50 cursor-pointer shrink-0"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          <span>{saving ? 'Saving...' : 'Save Changes'}</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-neutral-200 pb-3">
        {sectionButtons.map((btn) => (
          <button
            key={btn.key}
            type="button"
            onClick={() => setSection(btn.key)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              section === btn.key
                ? 'bg-[#111111] text-white'
                : 'bg-white border border-neutral-200 text-neutral-700 hover:bg-neutral-50'
            }`}
          >
            {btn.label}
          </button>
        ))}
      </div>

      <div className="rounded-2xl bg-white border border-neutral-200 p-6 space-y-5">
        {section === 'hero' && (
          <div className="space-y-4">
            <h3 className="font-display text-base font-bold text-neutral-900">Home Hero Section</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Headline Line 1
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={draft.homeHero.headlineLine1}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      homeHero: { ...draft.homeHero, headlineLine1: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Headline Line 2
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={draft.homeHero.headlineLine2}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      homeHero: { ...draft.homeHero, headlineLine2: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Intro Paragraph
              </label>
              <textarea
                rows={3}
                disabled={!canEdit}
                value={draft.homeHero.introParagraph}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    homeHero: { ...draft.homeHero, introParagraph: e.target.value },
                  })
                }
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Primary CTA Label
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={draft.homeHero.primaryCtaLabel}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      homeHero: { ...draft.homeHero, primaryCtaLabel: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Secondary CTA Label
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={draft.homeHero.secondaryCtaLabel}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      homeHero: { ...draft.homeHero, secondaryCtaLabel: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <ImageUploadField
              label="Home Hero Background Image"
              value={draft.homeHero.heroImageUrl}
              onChange={(url) =>
                setDraft({ ...draft, homeHero: { ...draft.homeHero, heroImageUrl: url } })
              }
              folder="hero"
              disabled={!canEdit}
            />
            <ImageUploadField
              label="Optional Home Hero Emblem / Overlay Logo"
              value={draft.homeHero.heroLogoUrl}
              onChange={(url) =>
                setDraft({ ...draft, homeHero: { ...draft.homeHero, heroLogoUrl: url } })
              }
              folder="hero"
              helperText="Leave empty to display only the clean headline without an extra emblem."
              disabled={!canEdit}
            />
          </div>
        )}

        {section === 'story' && (
          <div className="space-y-4">
            <h3 className="font-display text-base font-bold text-neutral-900">
              Watch Our Story Modal
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Eyebrow</label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={draft.watchStory.eyebrow}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      watchStory: { ...draft.watchStory, eyebrow: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Title</label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={draft.watchStory.title}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      watchStory: { ...draft.watchStory, title: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Description
              </label>
              <textarea
                rows={3}
                disabled={!canEdit}
                value={draft.watchStory.description}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    watchStory: { ...draft.watchStory, description: e.target.value },
                  })
                }
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Optional Video Embed URL (YouTube/Vimeo/MP4)
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={draft.watchStory.videoUrl}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    watchStory: { ...draft.watchStory, videoUrl: e.target.value },
                  })
                }
                placeholder="https://www.youtube.com/embed/..."
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </div>
            <ImageUploadField
              label="Watch Our Story Visual / Poster Image"
              value={draft.watchStory.imageUrl}
              onChange={(url) =>
                setDraft({ ...draft, watchStory: { ...draft.watchStory, imageUrl: url } })
              }
              folder="hero"
              disabled={!canEdit}
            />
          </div>
        )}

        {section === 'whoweare' && (
          <div className="space-y-5">
            <h3 className="font-display text-base font-bold text-neutral-900">
              Who We Are &amp; Ecosystem Copy
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Heading Prefix
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={draft.whoWeAre.headingPrefix}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      whoWeAre: { ...draft.whoWeAre, headingPrefix: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Highlighted Word
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={draft.whoWeAre.headingHighlight}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      whoWeAre: { ...draft.whoWeAre, headingHighlight: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <ImageUploadField
              label="Who We Are Featured Image"
              value={draft.whoWeAre.imageUrl}
              onChange={(url) =>
                setDraft({ ...draft, whoWeAre: { ...draft.whoWeAre, imageUrl: url } })
              }
              folder="hero"
              disabled={!canEdit}
            />
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Who We Are Paragraphs (one paragraph per line)
              </label>
              <textarea
                rows={6}
                disabled={!canEdit}
                value={draft.whoWeAre.paragraphs.join('\n\n')}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    whoWeAre: {
                      ...draft.whoWeAre,
                      paragraphs: e.target.value
                        .split(/\n{2,}/)
                        .map((p) => p.trim())
                        .filter(Boolean),
                    },
                  })
                }
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="pt-4 border-t border-neutral-200 space-y-3">
              <h4 className="font-display text-sm font-bold text-neutral-900">
                Ecosystem Section Header
              </h4>
              <input
                type="text"
                disabled={!canEdit}
                value={draft.ecosystemSection.title}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    ecosystemSection: { ...draft.ecosystemSection, title: e.target.value },
                  })
                }
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
              <textarea
                rows={2}
                disabled={!canEdit}
                value={draft.ecosystemSection.description}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    ecosystemSection: { ...draft.ecosystemSection, description: e.target.value },
                  })
                }
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
        )}

        {section === 'stats_workflow' && (
          <div className="space-y-6">
            <div className="space-y-3">
              <h3 className="font-display text-base font-bold text-neutral-900">
                Why Choose Us &amp; Metrics Bar
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  disabled={!canEdit}
                  value={draft.whyChooseUs.eyebrow}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      whyChooseUs: { ...draft.whyChooseUs, eyebrow: e.target.value },
                    })
                  }
                  placeholder="Eyebrow"
                  className="rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  disabled={!canEdit}
                  value={draft.whyChooseUs.title}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      whyChooseUs: { ...draft.whyChooseUs, title: e.target.value },
                    })
                  }
                  placeholder="Section Title"
                  className="rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                />
              </div>
              <textarea
                rows={2}
                disabled={!canEdit}
                value={draft.whyChooseUs.description}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    whyChooseUs: { ...draft.whyChooseUs, description: e.target.value },
                  })
                }
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                {draft.whyChooseUs.stats.map((stat, idx) => (
                  <div key={stat.id} className="p-3.5 rounded-xl border border-neutral-200 space-y-2">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        disabled={!canEdit || stat.autoBrandCount}
                        value={stat.value}
                        onChange={(e) => {
                          const next = [...draft.whyChooseUs.stats];
                          next[idx] = { ...stat, value: e.target.value };
                          setDraft({
                            ...draft,
                            whyChooseUs: { ...draft.whyChooseUs, stats: next },
                          });
                        }}
                        className="w-24 rounded-lg border border-neutral-300 px-2.5 py-1.5 text-sm font-bold disabled:bg-neutral-100"
                      />
                      <input
                        type="text"
                        disabled={!canEdit}
                        value={stat.label}
                        onChange={(e) => {
                          const next = [...draft.whyChooseUs.stats];
                          next[idx] = { ...stat, label: e.target.value };
                          setDraft({
                            ...draft,
                            whyChooseUs: { ...draft.whyChooseUs, stats: next },
                          });
                        }}
                        className="flex-1 rounded-lg border border-neutral-300 px-2.5 py-1.5 text-xs font-semibold"
                      />
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs text-neutral-600">
                      <input
                        type="checkbox"
                        disabled={!canEdit}
                        checked={Boolean(stat.autoBrandCount)}
                        onChange={(e) => {
                          const next = [...draft.whyChooseUs.stats];
                          next[idx] = { ...stat, autoBrandCount: e.target.checked };
                          setDraft({
                            ...draft,
                            whyChooseUs: { ...draft.whyChooseUs, stats: next },
                          });
                        }}
                      />
                      <span>Auto-sync value with live active brand count</span>
                    </label>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-neutral-200 space-y-3">
              <h3 className="font-display text-base font-bold text-neutral-900">
                Workflow Steps
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {draft.workflowSection.steps.map((step, idx) => (
                  <div key={step.id} className="p-3.5 rounded-xl border border-neutral-200 space-y-2">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        disabled={!canEdit}
                        value={step.step}
                        onChange={(e) => {
                          const next = [...draft.workflowSection.steps];
                          next[idx] = { ...step, step: e.target.value };
                          setDraft({
                            ...draft,
                            workflowSection: { ...draft.workflowSection, steps: next },
                          });
                        }}
                        className="w-16 rounded-lg border border-neutral-300 px-2 py-1 text-xs font-bold"
                      />
                      <input
                        type="text"
                        disabled={!canEdit}
                        value={step.title}
                        onChange={(e) => {
                          const next = [...draft.workflowSection.steps];
                          next[idx] = { ...step, title: e.target.value };
                          setDraft({
                            ...draft,
                            workflowSection: { ...draft.workflowSection, steps: next },
                          });
                        }}
                        className="flex-1 rounded-lg border border-neutral-300 px-2.5 py-1 text-xs font-bold"
                      />
                    </div>
                    <textarea
                      rows={2}
                      disabled={!canEdit}
                      value={step.description}
                      onChange={(e) => {
                        const next = [...draft.workflowSection.steps];
                        next[idx] = { ...step, description: e.target.value };
                        setDraft({
                          ...draft,
                          workflowSection: { ...draft.workflowSection, steps: next },
                        });
                      }}
                      className="w-full rounded-lg border border-neutral-300 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {section === 'page_heroes' && (
          <div className="space-y-6">
            <h3 className="font-display text-base font-bold text-neutral-900">
              Inner Page Hero Banners
            </h3>
            {(['news', 'brands', 'about', 'contact', 'clients'] as const).map((pageKey) => {
              const cfg = draft.pageHeroes[pageKey];
              return (
                <div
                  key={pageKey}
                  className="p-4 rounded-xl border border-neutral-200 bg-neutral-50/60 space-y-3"
                >
                  <p className="text-xs font-bold uppercase tracking-wider text-[#E51B2A]">
                    {pageKey} Page Hero
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={cfg.eyebrow}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          pageHeroes: {
                            ...draft.pageHeroes,
                            [pageKey]: { ...cfg, eyebrow: e.target.value },
                          },
                        })
                      }
                      placeholder="Eyebrow"
                      className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={cfg.title}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          pageHeroes: {
                            ...draft.pageHeroes,
                            [pageKey]: { ...cfg, title: e.target.value },
                          },
                        })
                      }
                      placeholder="Page Title"
                      className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-semibold"
                    />
                  </div>
                  <textarea
                    rows={2}
                    disabled={!canEdit}
                    value={cfg.subtitle}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        pageHeroes: {
                          ...draft.pageHeroes,
                          [pageKey]: { ...cfg, subtitle: e.target.value },
                        },
                      })
                    }
                    className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs"
                  />
                  <ImageUploadField
                    label={`${pageKey.toUpperCase()} Hero Banner Image`}
                    value={cfg.bannerImageUrl}
                    onChange={(url) =>
                      setDraft({
                        ...draft,
                        pageHeroes: {
                          ...draft.pageHeroes,
                          [pageKey]: { ...cfg, bannerImageUrl: url },
                        },
                      })
                    }
                    folder="hero"
                    disabled={!canEdit}
                  />
                </div>
              );
            })}
          </div>
        )}

        {section === 'about_page' && (
          <div className="space-y-4">
            <h3 className="font-display text-base font-bold text-neutral-900">
              About Us Model &amp; Leadership
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                disabled={!canEdit}
                value={draft.aboutPage.modelEyebrow}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    aboutPage: { ...draft.aboutPage, modelEyebrow: e.target.value },
                  })
                }
                placeholder="Eyebrow"
                className="rounded-lg border border-neutral-300 px-3 py-2 text-xs"
              />
              <input
                type="text"
                disabled={!canEdit}
                value={draft.aboutPage.modelTitlePrefix}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    aboutPage: { ...draft.aboutPage, modelTitlePrefix: e.target.value },
                  })
                }
                placeholder="Title Prefix"
                className="rounded-lg border border-neutral-300 px-3 py-2 text-xs"
              />
              <input
                type="text"
                disabled={!canEdit}
                value={draft.aboutPage.modelTitleHighlight}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    aboutPage: { ...draft.aboutPage, modelTitleHighlight: e.target.value },
                  })
                }
                placeholder="Highlighted Title"
                className="rounded-lg border border-neutral-300 px-3 py-2 text-xs"
              />
            </div>
            <textarea
              rows={2}
              disabled={!canEdit}
              value={draft.aboutPage.modelDescription}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  aboutPage: { ...draft.aboutPage, modelDescription: e.target.value },
                })
              }
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(
                [
                  ['purposeTitle', 'purposeBody', 'Pillar 1'],
                  ['structureTitle', 'structureBody', 'Pillar 2'],
                  ['standardTitle', 'standardBody', 'Pillar 3'],
                ] as const
              ).map(([titleKey, bodyKey, lbl]) => (
                <div key={titleKey} className="p-3.5 rounded-xl border border-neutral-200 space-y-2">
                  <p className="text-[11px] font-bold uppercase text-neutral-500">{lbl}</p>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={draft.aboutPage[titleKey]}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        aboutPage: { ...draft.aboutPage, [titleKey]: e.target.value },
                      })
                    }
                    className="w-full rounded-lg border border-neutral-300 px-2.5 py-1.5 text-xs font-semibold"
                  />
                  <textarea
                    rows={3}
                    disabled={!canEdit}
                    value={draft.aboutPage[bodyKey]}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        aboutPage: { ...draft.aboutPage, [bodyKey]: e.target.value },
                      })
                    }
                    className="w-full rounded-lg border border-neutral-300 px-2.5 py-1.5 text-xs"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {section === 'contact_whatsapp_socials' && (
          <div className="space-y-6">
            <div className="space-y-3">
              <h3 className="font-display text-base font-bold text-neutral-900">
                Company Contact Information
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    disabled={!canEdit}
                    value={draft.company.email}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        company: { ...draft.company, email: e.target.value },
                      })
                    }
                    className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Phone Number
                  </label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={draft.company.phone}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        company: { ...draft.company, phone: e.target.value },
                      })
                    }
                    className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Corporate Address
                  </label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={draft.company.address}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        company: { ...draft.company, address: e.target.value },
                      })
                    }
                    className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Office Hours
                  </label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={draft.company.officeHours}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        company: { ...draft.company, officeHours: e.target.value },
                      })
                    }
                    className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Footer Copyright Text
                  </label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={draft.company.copyrightText}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        company: { ...draft.company, copyrightText: e.target.value },
                      })
                    }
                    className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-neutral-200 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-neutral-900">
                  WhatsApp Floating Button &amp; Rotating Bubbles
                </h3>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-700">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={draft.whatsapp.enabled}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        whatsapp: { ...draft.whatsapp, enabled: e.target.checked },
                      })
                    }
                  />
                  <span>Enabled</span>
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    WhatsApp Number
                  </label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={draft.whatsapp.phoneNumber}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        whatsapp: { ...draft.whatsapp, phoneNumber: e.target.value },
                      })
                    }
                    className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Prefill Chat Message
                  </label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={draft.whatsapp.prefillMessage}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        whatsapp: { ...draft.whatsapp, prefillMessage: e.target.value },
                      })
                    }
                    className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-neutral-700">
                    Bubble Prompt Messages ({draft.whatsapp.bubbles.length})
                  </label>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          whatsapp: {
                            ...draft.whatsapp,
                            bubbles: [...draft.whatsapp.bubbles, 'Chat with 360 Management!'],
                          },
                        })
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#E51B2A] hover:underline cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Bubble Message</span>
                    </button>
                  )}
                </div>
                {draft.whatsapp.bubbles.map((bubble, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={bubble}
                      onChange={(e) => {
                        const next = [...draft.whatsapp.bubbles];
                        next[idx] = e.target.value;
                        setDraft({ ...draft, whatsapp: { ...draft.whatsapp, bubbles: next } });
                      }}
                      className="flex-1 rounded-lg border border-neutral-300 px-3 py-1.5 text-xs"
                    />
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            whatsapp: {
                              ...draft.whatsapp,
                              bubbles: draft.whatsapp.bubbles.filter((_, i) => i !== idx),
                            },
                          })
                        }
                        aria-label="Remove bubble message"
                        className="p-1.5 text-neutral-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-neutral-200 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-neutral-900">
                  Social Media Buttons
                </h3>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        socials: [
                          ...draft.socials,
                          {
                            id: `social-${Date.now()}`,
                            platform: 'website',
                            label: 'Website',
                            href: 'https://360management.lk',
                            enabled: true,
                          },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#E51B2A] hover:underline cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Social Button</span>
                  </button>
                )}
              </div>
              <div className="space-y-2">
                {draft.socials.map((soc, idx) => (
                  <div
                    key={soc.id}
                    className="grid grid-cols-1 sm:grid-cols-[140px_140px_1fr_auto_auto] gap-2 items-center p-2.5 rounded-xl border border-neutral-200"
                  >
                    <select
                      disabled={!canEdit}
                      value={soc.platform}
                      onChange={(e) => {
                        const next = [...draft.socials];
                        next[idx] = { ...soc, platform: e.target.value as SocialPlatform };
                        setDraft({ ...draft, socials: next });
                      }}
                      className="rounded-lg border border-neutral-300 px-2 py-1.5 text-xs"
                    >
                      <option value="linkedin">LinkedIn</option>
                      <option value="facebook">Facebook</option>
                      <option value="instagram">Instagram</option>
                      <option value="youtube">YouTube</option>
                      <option value="twitter">Twitter / X</option>
                      <option value="tiktok">TikTok</option>
                      <option value="website">Website</option>
                    </select>
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={soc.label}
                      onChange={(e) => {
                        const next = [...draft.socials];
                        next[idx] = { ...soc, label: e.target.value };
                        setDraft({ ...draft, socials: next });
                      }}
                      placeholder="Label"
                      className="rounded-lg border border-neutral-300 px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="url"
                      disabled={!canEdit}
                      value={soc.href}
                      onChange={(e) => {
                        const next = [...draft.socials];
                        next[idx] = { ...soc, href: e.target.value };
                        setDraft({ ...draft, socials: next });
                      }}
                      placeholder="https://..."
                      className="rounded-lg border border-neutral-300 px-2.5 py-1.5 text-xs"
                    />
                    <label className="inline-flex items-center gap-1 text-xs">
                      <input
                        type="checkbox"
                        disabled={!canEdit}
                        checked={soc.enabled}
                        onChange={(e) => {
                          const next = [...draft.socials];
                          next[idx] = { ...soc, enabled: e.target.checked };
                          setDraft({ ...draft, socials: next });
                        }}
                      />
                      <span>Show</span>
                    </label>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            socials: draft.socials.filter((_, i) => i !== idx),
                          })
                        }
                        aria-label="Delete social link"
                        className="p-1.5 text-neutral-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

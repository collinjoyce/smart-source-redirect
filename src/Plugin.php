<?php

namespace collinjoyce\smartSourceRedirect;

use Craft;
use craft\base\Plugin as BasePlugin;
use craft\elements\Entry;
use craft\helpers\StringHelper;
use collinjoyce\smartSourceRedirect\assetbundles\SmartSourceRedirectAsset;

class Plugin extends BasePlugin
{
    public string $schemaVersion = '1.0.0';

    public function init(): void
    {
        parent::init();

        $request = Craft::$app->getRequest();
        if (!$request->getIsCpRequest()) {
            return;
        }

        // Build both maps (cached 5 min so we hit the DB as little as possible)
        $maps = $this->getMaps();

        // Inject into JS so the asset bundle can intercept sidebar clicks
        // before Craft's PJAX handler ever fires.
        if (!empty($maps['source']) || !empty($maps['path'])) {
            $js = 'window.__ssrSource=' . json_encode($maps['source'], JSON_UNESCAPED_SLASHES) . ';'
                . 'window.__ssrPath='   . json_encode($maps['path'],   JSON_UNESCAPED_SLASHES) . ';';
            Craft::$app->getView()->registerJs($js, \craft\web\View::POS_HEAD);
        }

        Craft::$app->getView()->registerAssetBundle(SmartSourceRedirectAsset::class);

        // PHP-level redirect: handle ALL CP GET requests (including PJAX).
        // We return a plain 302; fetch() follows it transparently and Craft's
        // navigation handler detects the URL change → full-page navigation.
        if (!$request->getIsGet()) {
            return;
        }

        $editUrl = null;

        // 1. Source key in query string (refresh / paste / source-sidebar click)
        $source = $request->getQueryParam('source');
        if ($source && isset($maps['source'][$source])) {
            $editUrl = $maps['source'][$source];
        }

        // 2. Path match (global sidebar click that has no source param)
        if (!$editUrl) {
            $path = '/' . ltrim($request->getPathInfo(), '/');
            if (isset($maps['path'][$path])) {
                $editUrl = $maps['path'][$path];
            }
        }

        if (!$editUrl) {
            return;
        }

        Craft::$app->on(\yii\base\Application::EVENT_BEFORE_REQUEST, function () use ($editUrl) {
            Craft::$app->getResponse()->redirect($editUrl)->send();
            Craft::$app->end();
        });
    }

    /**
     * Returns ['source' => [sourceKey => editUrl], 'path' => [cpPath => editUrl]].
     * Built fresh on every CP request — no caching so new sources appear immediately.
     */
    private function getMaps(): array
    {
        $sourceMap = [];
        $pathMap   = [];

        try {
            $cpTrigger  = Craft::$app->getConfig()->getGeneral()->cpTrigger;
            $allSources = Craft::$app->getElementSources()->getSources(Entry::class);

            foreach ($allSources as $source) {
                $key = $source['key'] ?? '';
                if (!str_starts_with($key, 'custom:')) {
                    continue;
                }
                if (empty($source['condition'])) {
                    continue;
                }

                $query     = Entry::find()->limit(2);
                $condition = Craft::$app->getConditions()->createCondition($source['condition']);
                $condition->modifyQuery($query);

                $entries = $query->all();
                if (count($entries) !== 1) {
                    continue;
                }

                $editUrl = $entries[0]->getCpEditUrl();
                if (!$editUrl) {
                    continue;
                }

                // Source-key map (covers direct URL / refresh)
                $sourceMap[$key] = $editUrl;

                // Path map: covers global-nav clicks where the href has no ?source=
                // Craft 5 CP pattern:  /admin/content/{sectionHandle}/{entryTypeHandle}
                // Fall back to /admin/content/{sectionHandle} for single-type sections
                try {
                    $section   = $entries[0]->getSection();
                    $entryType = $entries[0]->getType();

                    $sectionSlug   = StringHelper::toKebabCase($section->handle);
                    $entryTypeSlug = StringHelper::toKebabCase($entryType->handle);

                    $base    = '/' . trim($cpTrigger, '/') . '/content/';
                    $paths   = [];
                    $paths[] = rtrim($base . $sectionSlug . '/' . $entryTypeSlug, '/');
                    $paths[] = rtrim($base . $sectionSlug, '/');

                    foreach ($paths as $p) {
                        $pathMap[$p] = $editUrl;
                    }
                } catch (\Throwable) {
                    // Section/type lookup failed — skip path entry, source key still works
                }
            }
        } catch (\Throwable $e) {
            Craft::warning('SmartSourceRedirect: ' . $e->getMessage(), __METHOD__);
        }

        return ['source' => $sourceMap, 'path' => $pathMap];
    }
}

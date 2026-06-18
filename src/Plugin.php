<?php

namespace collinjoyce\smartSourceRedirect;

use Craft;
use craft\base\Plugin as BasePlugin;
use craft\elements\Entry;
use yii\base\Event;

class Plugin extends BasePlugin
{
    public string $schemaVersion = '1.0.0';

    public function init(): void
    {
        parent::init();

        $request = Craft::$app->getRequest();

        // Only intercept non-Ajax GET requests to the CP with a custom source param
        if (!$request->getIsCpRequest() || !$request->getIsGet() || $request->getIsAjax()) {
            return;
        }

        $source = $request->getQueryParam('source');
        if (!$source || !str_starts_with($source, 'custom:')) {
            return;
        }

        // Defer until after all plugins have bootstrapped so sources are complete
        Event::on(
            \yii\web\Application::class,
            \yii\web\Application::EVENT_BEFORE_REQUEST,
            function () use ($source) {
                $this->maybeRedirectToEntry($source);
            }
        );
    }

    private function maybeRedirectToEntry(string $source): void
    {
        // Find the matching custom source definition for entries
        $allSources = Craft::$app->getElementSources()->getSources(Entry::class);
        $sourceData = $this->findSourceByKey($allSources, $source);

        if ($sourceData === null || empty($sourceData['condition'])) {
            return;
        }

        // Apply the source's stored condition to a query (limit 2 — we only care about "exactly 1")
        $query = Entry::find()->limit(2);
        $condition = Craft::$app->getConditions()->createCondition($sourceData['condition']);
        $condition->modifyQuery($query);

        $entries = $query->all();
        if (count($entries) !== 1) {
            return;
        }

        $editUrl = $entries[0]->getCpEditUrl();
        if (!$editUrl) {
            return;
        }

        // Issue an HTTP redirect — no HTML rendered, no flash
        Craft::$app->getResponse()->redirect($editUrl)->send();
        Craft::$app->end();
    }

    private function findSourceByKey(array $sources, string $key): ?array
    {
        foreach ($sources as $source) {
            if (($source['key'] ?? '') === $key) {
                return $source;
            }
            // Custom sources can be nested under groups
            if (!empty($source['nested'])) {
                $found = $this->findSourceByKey($source['nested'], $key);
                if ($found !== null) {
                    return $found;
                }
            }
        }
        return null;
    }
}

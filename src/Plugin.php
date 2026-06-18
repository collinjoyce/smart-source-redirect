<?php

namespace collinjoyce\smartSourceRedirect;

use Craft;
use craft\base\Plugin as BasePlugin;
use collinjoyce\smartSourceRedirect\assetbundles\SmartSourceRedirectAsset;

class Plugin extends BasePlugin
{
    public string $schemaVersion = '1.0.0';

    public function init(): void
    {
        parent::init();

        if (!Craft::$app->getRequest()->getIsCpRequest()) {
            return;
        }

        Craft::$app->getView()->registerAssetBundle(SmartSourceRedirectAsset::class);
    }
}

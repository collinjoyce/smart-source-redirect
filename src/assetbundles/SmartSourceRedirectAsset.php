<?php

namespace collinjoyce\smartSourceRedirect\assetbundles;

use craft\web\AssetBundle;
use craft\web\assets\cp\CpAsset;

class SmartSourceRedirectAsset extends AssetBundle
{
    public function init(): void
    {
        $this->sourcePath = __DIR__ . '/dist';

        $this->depends = [
            CpAsset::class,
        ];

        $this->js = [
            'smart-source-redirect.js',
        ];

        parent::init();
    }
}

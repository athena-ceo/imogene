/**
 * 
 */
package com.mothra.imogene;

import java.io.File;
import java.io.FilenameFilter;

/**
 * @author Harley Davis
 *
 */
public class ImageFileFilter implements FilenameFilter {
	
	private static String[] DEFAULT_EXTENSIONS = {
		".jpg", ".jpeg", ".png", ".gif"
	};
	
	/**
	 *
	 * @return List of image file extensions we support
	 */
	public static String[] imageFileExtensions() {
		return DEFAULT_EXTENSIONS;
	}
	
	private String[] _extensions = DEFAULT_EXTENSIONS;

	/* (non-Javadoc)
	 * @see java.io.FilenameFilter#accept(java.io.File, java.lang.String)
	 */
	@Override
	public boolean accept(File dir, String fname) {
		String fnamel = fname.toLowerCase();
		for (String ext : _extensions) {
			if (fnamel.endsWith(ext)) {
				return true;
			}
		}
		return false;
	}
	
	public ImageFileFilter() {
		_extensions = DEFAULT_EXTENSIONS;
	}
	
	public ImageFileFilter(String[] exts) {
		_extensions = exts;
	}
	
	public String[] getExtensions() { return _extensions; }

}

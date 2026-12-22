package com.mothra.imogene;

import java.awt.Component;
import java.awt.Container;
import java.io.*;
import java.text.DecimalFormat;
import java.text.Format;
import java.util.*;

import javax.swing.ImageIcon;
import javax.swing.Spring;
import javax.swing.SpringLayout;

public class Util {
	private static Random _random = new Random();

	public static int rnd(int lower, int upper) {
		return _random.nextInt(upper-lower+1)+lower;
	}
	
	/**
	 * 
	 * @return random % 0.0 - 1.0, resolution 10000
	 */
	public static float rndPercent() {
		float f = (float)rnd(0, 10000);
		return f / 10000.0f;
	}

	/** 
	* Given a Dictionary of Objects pointing to weights, returns the index of one randomly.
	* The chance of a given index being returned is proportional to its weight.
	* This is typically used to choose an individual, mutation, or gene from a weighted dictionary
	* 
	* @param weights A dictionary of keys pointing to weights
	* @param total The sum of all the weights.  If -1, computed by the function.
	* @return The key of one of the weights, chosen randomly but weighted.
	**/ 
	public static <T> T weightedRnd(Map<T, Integer> weightMap, int total) {
		T result = null;
		if (total < 0) {
			total = 0;
			for (Integer elt : weightMap.values()) {
				total += elt.intValue();
			}
		}
		if (total == 0) {
			System.out.println("*** No total - nothing to do.");
			result = null;
		} else {
			int r = rnd(0, total);
			int sum = 0;
			for (T key : weightMap.keySet()) {
				int weight = weightMap.get(key).intValue();
				sum += weight;
				if (r < sum){
					result = key;
					break;
				}
			}
		}
		return result;
	}
	
	public static void writeCSVElements(PrintWriter sw, String[] elements) {
		int nElements = elements.length;
		for (int i = 0; i < nElements; i++) {
			writeCSVString(sw, elements[i], i < nElements - 1);
		}
	}

	public static void writeCSVString(PrintWriter sw, String element, boolean comma) {
		// sw.Write('\"');
		sw.write(element);
		if (comma) {
			sw.write(", ");
		} else {
			// sw.Write('\"');
		}
	}

	public static void writeCSVString(PrintWriter sw, int element, boolean comma) {
		writeCSVString(sw, Integer.toString(element), comma);
	}

	public static void ensureDirectory(String p) throws Exception {
		File f = new File(p);
		if (f.exists()) {
			if (!f.isDirectory()) {
				throw new Exception("File exists but not a directory: " + p);
			}
		} else {
			f.mkdir();
		}
	}
	
	/**
	 * 
	 * @param maxInput maximum possible value for value
	 * @param maxOutput maximum possible value for return
	 * @param value value to scale
	 * @return Returns value scaled from [0..maxInput] to [0..maxOutput]
	 */
	public static int scale(int value, int maxInput, int maxOutput) {
		return (value * maxOutput) / maxInput;
	}
	
	public static double dscale(int x, int max) {
		return (double)x / (double)max;
	}
	
	public final static double DEF_MAX = 255.0d;
	
	public static double dscale(int x) {
		return (double)x / DEF_MAX;
	}
	
	public static int iscale(double d, int max) {
		return (int)(d * max);
	}
	
	public static int scale(double d, double maxInput, double maxOutput) {
		return (int)((d * maxOutput)/maxInput);
	}
	
	public static int iscale(double d) {
		return (int)(d * DEF_MAX);
	}

	/**
	 * @param msg
	 */
	public static void error(String msg) {
		System.out.println(msg);
	}
	
	public static long lastTotalMemory = 0;
	public static long lastFreeMemory = 0;
	public static final Format memFormat = new DecimalFormat("#,###,### 'kb'");
	
	public static void memoryReport() {
		System.gc();
		Runtime rt = Runtime.getRuntime();
		long total = rt.totalMemory();
		long max = rt.maxMemory();
		long free = rt.freeMemory();
		long totalDelta = total - lastTotalMemory ;
		long freeDelta = free - lastFreeMemory;
		System.out.println("Current memory: " + memFormat.format(total / 1024));
		System.out.println("Maximum memory: " + memFormat.format(max / 1024));
		System.out.println("Free memory:    " + memFormat.format(free / 1024));
		System.out.println("Delta current:  " + memFormat.format(totalDelta / 1024));
		System.out.println("Delta free:     " + memFormat.format(freeDelta / 1024));
		lastTotalMemory = total;
		lastFreeMemory = free;
	}
	
	/**
     * A debugging utility that prints to stdout the component's
     * minimum, preferred, and maximum sizes.
     */
    public static void printSizes(Component c) {
        System.out.println("minimumSize = " + c.getMinimumSize());
        System.out.println("preferredSize = " + c.getPreferredSize());
        System.out.println("maximumSize = " + c.getMaximumSize());
    }

    /**
     * Aligns the first <code>rows</code> * <code>cols</code>
     * components of <code>parent</code> in
     * a grid. Each component is as big as the maximum
     * preferred width and height of the components.
     * The parent is made just big enough to fit them all.
     *
     * @param rows number of rows
     * @param cols number of columns
     * @param initialX x location to start the grid at
     * @param initialY y location to start the grid at
     * @param xPad x padding between cells
     * @param yPad y padding between cells
     */
    public static void makeGrid(Container parent,
                                int rows, int cols,
                                int initialX, int initialY,
                                int xPad, int yPad) {
        SpringLayout layout;
        try {
            layout = (SpringLayout)parent.getLayout();
        } catch (ClassCastException exc) {
            System.err.println("The first argument to makeGrid must use SpringLayout.");
            return;
        }

        Spring xPadSpring = Spring.constant(xPad);
        Spring yPadSpring = Spring.constant(yPad);
        Spring initialXSpring = Spring.constant(initialX);
        Spring initialYSpring = Spring.constant(initialY);
        int max = rows * cols;

        //Calculate Springs that are the max of the width/height so that all
        //cells have the same size.
        Spring maxWidthSpring = layout.getConstraints(parent.getComponent(0)).
                                    getWidth();
        Spring maxHeightSpring = layout.getConstraints(parent.getComponent(0)).
                                    getWidth();
        for (int i = 1; i < max; i++) {
            SpringLayout.Constraints cons = layout.getConstraints(
                                            parent.getComponent(i));

            maxWidthSpring = Spring.max(maxWidthSpring, cons.getWidth());
            maxHeightSpring = Spring.max(maxHeightSpring, cons.getHeight());
        }

        //Apply the new width/height Spring. This forces all the
        //components to have the same size.
        for (int i = 0; i < max; i++) {
            SpringLayout.Constraints cons = layout.getConstraints(
                                            parent.getComponent(i));

            cons.setWidth(maxWidthSpring);
            cons.setHeight(maxHeightSpring);
        }

        //Then adjust the x/y constraints of all the cells so that they
        //are aligned in a grid.
        SpringLayout.Constraints lastCons = null;
        SpringLayout.Constraints lastRowCons = null;
        for (int i = 0; i < max; i++) {
            SpringLayout.Constraints cons = layout.getConstraints(
                                                 parent.getComponent(i));
            if (i % cols == 0) { //start of new row
                lastRowCons = lastCons;
                cons.setX(initialXSpring);
            } else { //x position depends on previous component
                cons.setX(Spring.sum(lastCons.getConstraint(SpringLayout.EAST),
                                     xPadSpring));
            }

            if (i / cols == 0) { //first row
                cons.setY(initialYSpring);
            } else { //y position depends on previous row
                cons.setY(Spring.sum(lastRowCons.getConstraint(SpringLayout.SOUTH),
                                     yPadSpring));
            }
            lastCons = cons;
        }

        //Set the parent's size.
        SpringLayout.Constraints pCons = layout.getConstraints(parent);
        pCons.setConstraint(SpringLayout.SOUTH,
                            Spring.sum(
                                Spring.constant(yPad),
                                lastCons.getConstraint(SpringLayout.SOUTH)));
        pCons.setConstraint(SpringLayout.EAST,
                            Spring.sum(
                                Spring.constant(xPad),
                                lastCons.getConstraint(SpringLayout.EAST)));
    }

    /* Used by makeCompactGrid. */
    private static SpringLayout.Constraints getConstraintsForCell(
                                                int row, int col,
                                                Container parent,
                                                int cols) {
        SpringLayout layout = (SpringLayout) parent.getLayout();
        Component c = parent.getComponent(row * cols + col);
        return layout.getConstraints(c);
    }

    /**
     * Aligns the first <code>rows</code> * <code>cols</code>
     * components of <code>parent</code> in
     * a grid. Each component in a column is as wide as the maximum
     * preferred width of the components in that column;
     * height is similarly determined for each row.
     * The parent is made just big enough to fit them all.
     *
     * @param rows number of rows
     * @param cols number of columns
     * @param initialX x location to start the grid at
     * @param initialY y location to start the grid at
     * @param xPad x padding between cells
     * @param yPad y padding between cells
     */
    public static void makeCompactGrid(Container parent,
                                       int rows, int cols,
                                       int initialX, int initialY,
                                       int xPad, int yPad) {
        SpringLayout layout;
        try {
            layout = (SpringLayout)parent.getLayout();
        } catch (ClassCastException exc) {
            System.err.println("The first argument to makeCompactGrid must use SpringLayout.");
            return;
        }

        //Align all cells in each column and make them the same width.
        Spring x = Spring.constant(initialX);
        for (int c = 0; c < cols; c++) {
            Spring width = Spring.constant(0);
            for (int r = 0; r < rows; r++) {
                width = Spring.max(width,
                                   getConstraintsForCell(r, c, parent, cols).
                                       getWidth());
            }
            for (int r = 0; r < rows; r++) {
                SpringLayout.Constraints constraints =
                        getConstraintsForCell(r, c, parent, cols);
                constraints.setX(x);
                constraints.setWidth(width);
            }
            x = Spring.sum(x, Spring.sum(width, Spring.constant(xPad)));
        }

        //Align all cells in each row and make them the same height.
        Spring y = Spring.constant(initialY);
        for (int r = 0; r < rows; r++) {
            Spring height = Spring.constant(0);
            for (int c = 0; c < cols; c++) {
                height = Spring.max(height,
                                    getConstraintsForCell(r, c, parent, cols).
                                        getHeight());
            }
            for (int c = 0; c < cols; c++) {
                SpringLayout.Constraints constraints =
                        getConstraintsForCell(r, c, parent, cols);
                constraints.setY(y);
                constraints.setHeight(height);
            }
            y = Spring.sum(y, Spring.sum(height, Spring.constant(yPad)));
        }

        //Set the parent's size.
        SpringLayout.Constraints pCons = layout.getConstraints(parent);
        pCons.setConstraint(SpringLayout.SOUTH, y);
        pCons.setConstraint(SpringLayout.EAST, x);
    }
    
    public static String getExtension(File f) {
        String ext = null;
        String s = f.getName();
        int i = s.lastIndexOf('.');

        if (i > 0 &&  i < s.length() - 1) {
            ext = s.substring(i+1).toLowerCase();
        }
        return ext;
    }

    /** Returns an ImageIcon, or null if the path was invalid. */
    protected static ImageIcon createImageIcon(String path) {
        java.net.URL imgURL = Util.class.getResource(path);
        if (imgURL != null) {
            return new ImageIcon(imgURL);
        } else {
            System.err.println("Couldn't find file: " + path);
            return null;
        }
    }
}






